import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  GET as kategoriGet,
  POST as kategoriPost,
  PATCH as kategoriPatch,
  DELETE as kategoriDelete,
} from "@/app/api/kategori-tujuan/route";
import {
  PATCH as kategoriIdPatch,
  DELETE as kategoriIdDelete,
} from "@/app/api/kategori-tujuan/[id]/route";
import { GET as kategoriTransaksiGet } from "@/app/api/kategori-tujuan/[id]/transaksi/route";
import { POST as rulesPost, PUT as rulesPut } from "@/app/api/rules/route";
import { POST as uploadPost } from "@/app/api/upload/route";
import { GET as dashboardGet } from "@/app/api/dashboard/route";
import { GET as laporanGet } from "@/app/api/laporan/route";
import { calculateSaldoByNormal, calculateSaldoKategori } from "@/lib/categorize";

const TEST_BATCH_FILENAMES = [
  "test_5a1_pemasukan.csv",
  "test_5a1_pengeluaran.csv",
  "test_5a1_transfer_idr.csv",
  "test_5a1_transfer_usd_idr.csv",
];
const TEST_RULE_KEYWORDS = [
  "Test5A1_PinjamanBCA",
  "Test5A1_BeliMesin",
  "Test5A1_RuleCustomKat",
];
const TEST_KATEGORI_NAMES = [
  "Piutang Uji 5A1",
  "Kategori Nonaktif Uji 5A1",
];

async function cleanupTest5A1() {
  const batches = await prisma.uploadBatch.findMany({
    where: { filename: { in: TEST_BATCH_FILENAMES } },
  });
  for (const b of batches) {
    await prisma.jurnalNeraca.deleteMany({
      where: {
        OR: [
          { pemasukan: { uploadBatchId: b.id } },
          { pengeluaran: { uploadBatchId: b.id } },
        ],
      },
    });
    await prisma.pemasukan.deleteMany({ where: { uploadBatchId: b.id } });
    await prisma.pengeluaran.deleteMany({ where: { uploadBatchId: b.id } });
    await prisma.pindahAkun.deleteMany({ where: { uploadBatchId: b.id } });
    await prisma.uploadBatch.delete({ where: { id: b.id } });
  }

  await prisma.jurnalNeraca.deleteMany({
    where: {
      deskripsi: { startsWith: "[TEST-5A1]" },
    },
  });

  await prisma.categorizationRule.deleteMany({
    where: { keyword: { in: TEST_RULE_KEYWORDS } },
  });

  await prisma.kategoriTujuan.deleteMany({
    where: { nama: { in: TEST_KATEGORI_NAMES } },
  });
}

describe("Langkah 5A-1: Kategori Tujuan, Validasi Rule, Transfer, dan Endpoint Rincian", () => {
  let initialCounts = {
    pemasukan: 0,
    pengeluaran: 0,
    pindahAkun: 0,
    jurnal: 0,
    rules: 0,
    kategori: 0,
  };

  let customKategoriId = "";
  let nonaktifKategoriId = "";

  beforeAll(async () => {
    await cleanupTest5A1();
    const [pemasukan, pengeluaran, pindahAkun, jurnal, rules, kategori] =
      await Promise.all([
        prisma.pemasukan.count(),
        prisma.pengeluaran.count(),
        prisma.pindahAkun.count(),
        prisma.jurnalNeraca.count(),
        prisma.categorizationRule.count(),
        prisma.kategoriTujuan.count(),
      ]);
    initialCounts = {
      pemasukan,
      pengeluaran,
      pindahAkun,
      jurnal,
      rules,
      kategori,
    };
  });

  afterAll(async () => {
    await cleanupTest5A1();
    const [pemasukan, pengeluaran, pindahAkun, jurnal, rules, kategori] =
      await Promise.all([
        prisma.pemasukan.count(),
        prisma.pengeluaran.count(),
        prisma.pindahAkun.count(),
        prisma.jurnalNeraca.count(),
        prisma.categorizationRule.count(),
        prisma.kategoriTujuan.count(),
      ]);
    expect(pemasukan).toBe(initialCounts.pemasukan);
    expect(pengeluaran).toBe(initialCounts.pengeluaran);
    expect(pindahAkun).toBe(initialCounts.pindahAkun);
    expect(jurnal).toBe(initialCounts.jurnal);
    expect(rules).toBe(initialCounts.rules);
    expect(kategori).toBe(initialCounts.kategori);
  });

  it("memastikan 8 kategori standar ter-seed dengan saldoNormal dan isSistem yang benar (termasuk Laba (Rugi) Berjalan dan Akumulasi Penyusutan)", async () => {
    const res = await kategoriGet(
      new NextRequest("http://localhost:3000/api/kategori-tujuan")
    );
    expect(res.status).toBe(200);
    const list: Array<{
      id: string;
      nama: string;
      kategoriNeraca: string;
      saldoNormal: string;
      isSistem: boolean;
      aktif: boolean;
    }> = await res.json();

    expect(list.length).toBeGreaterThanOrEqual(8);

    const byName = new Map(list.map((k) => [k.nama, k]));
    expect(byName.has("Laba Berjalan")).toBe(false);
    expect(byName.get("Kas Berjalan")).toMatchObject({
      kategoriNeraca: "ASET",
      saldoNormal: "DEBIT",
      isSistem: true,
      aktif: true,
    });
    expect(byName.get("Aset Tetap")).toMatchObject({
      kategoriNeraca: "ASET",
      saldoNormal: "DEBIT",
      isSistem: true,
      aktif: true,
    });
    expect(byName.get("Akumulasi Penyusutan Aset Tetap")).toMatchObject({
      kategoriNeraca: "ASET",
      saldoNormal: "KREDIT",
      isSistem: true,
      aktif: true,
    });
    expect(byName.get("Hutang Bank")).toMatchObject({
      kategoriNeraca: "LIABILITAS",
      saldoNormal: "KREDIT",
      isSistem: false,
      aktif: true,
    });
    expect(byName.get("Hutang Perorangan")).toMatchObject({
      kategoriNeraca: "LIABILITAS",
      saldoNormal: "KREDIT",
      isSistem: false,
      aktif: true,
    });
    expect(byName.get("Hutang Usaha")).toMatchObject({
      kategoriNeraca: "LIABILITAS",
      saldoNormal: "KREDIT",
      isSistem: false,
      aktif: true,
    });
    expect(byName.get("Modal Pemilik")).toMatchObject({
      kategoriNeraca: "EKUITAS",
      saldoNormal: "KREDIT",
      isSistem: true,
      aktif: true,
    });
    expect(byName.get("Laba (Rugi) Berjalan")).toMatchObject({
      kategoriNeraca: "EKUITAS",
      saldoNormal: "KREDIT",
      isSistem: true,
      aktif: true,
    });
  });

  it("menolak penonaktifan kategori sistem (isSistem = true)", async () => {
    const kas = await prisma.kategoriTujuan.findUniqueOrThrow({
      where: { nama: "Kas Berjalan" },
    });

    const res = await kategoriIdPatch(
      new NextRequest(`http://localhost:3000/api/kategori-tujuan/${kas.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: false }),
      }),
      { params: Promise.resolve({ id: kas.id }) }
    );

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/sistem.*tidak boleh dinonaktifkan/i);
  });

  it("menolak penggantian nama kategori lewat PATCH dan menolak penghapusan kategori terpakai", async () => {
    // 1. Buat kategori custom baru
    const createRes = await kategoriPost(
      new NextRequest("http://localhost:3000/api/kategori-tujuan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: "Piutang Uji 5A1",
          kategoriNeraca: "ASET",
          saldoNormal: "DEBIT",
          urutan: 10,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    customKategoriId = created.id;

    // 2. Coba ubah nama via PATCH -> harus ditolak 400
    const renameRes = await kategoriPatch(
      new NextRequest("http://localhost:3000/api/kategori-tujuan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: customKategoriId,
          nama: "Nama Baru Terlarang",
        }),
      })
    );
    expect(renameRes.status).toBe(400);
    const renameErr = await renameRes.json();
    expect(renameErr.error).toMatch(/nama kategori tidak boleh diubah/i);

    // 3. Pakai kategori tersebut di sebuah CategorizationRule
    const ruleRes = await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "Test5A1_RuleCustomKat",
          type: "PENGELUARAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "ASET",
          kategoriTujuanTerdampak: "Piutang Uji 5A1",
          targetValue: "Piutang Usaha",
          priority: 5,
        }),
      })
    );
    expect(ruleRes.status).toBe(201);

    // 4. Coba DELETE kategori yang sudah terpakai -> harus ditolak 400
    const delRes = await kategoriIdDelete(
      new NextRequest(
        `http://localhost:3000/api/kategori-tujuan/${customKategoriId}`,
        { method: "DELETE" }
      ),
      { params: Promise.resolve({ id: customKategoriId }) }
    );
    expect(delRes.status).toBe(400);
    const delErr = await delRes.json();
    expect(delErr.error).toMatch(/sudah dipakai.*tidak boleh dihapus/i);
  });

  it("menolak pembuatan/pembaruan rule dengan kategori nonaktif, salah pilar, tidak terdaftar, atau memakai Laba (Rugi) Berjalan", async () => {
    // Buat kategori dan nonaktifkan
    const createRes = await kategoriPost(
      new NextRequest("http://localhost:3000/api/kategori-tujuan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: "Kategori Nonaktif Uji 5A1",
          kategoriNeraca: "LIABILITAS",
          saldoNormal: "KREDIT",
          urutan: 99,
        }),
      })
    );
    const created = await createRes.json();
    nonaktifKategoriId = created.id;

    const patchRes = await kategoriIdPatch(
      new NextRequest(
        `http://localhost:3000/api/kategori-tujuan/${nonaktifKategoriId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ aktif: false }),
        }
      ),
      { params: Promise.resolve({ id: nonaktifKategoriId }) }
    );
    expect(patchRes.status).toBe(200);

    // a) Kategori nonaktif ditolak
    const inactiveRuleRes = await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "TestInactive",
          type: "PEMASUKAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "LIABILITAS",
          kategoriTujuanTerdampak: "Kategori Nonaktif Uji 5A1",
          targetValue: "Hutang",
        }),
      })
    );
    expect(inactiveRuleRes.status).toBe(400);
    expect((await inactiveRuleRes.json()).error).toMatch(/tidak aktif/i);

    // b) Salah pilar ditolak (Hutang Bank berada di LIABILITAS tapi dikirim ASET)
    const wrongPillarRes = await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "TestWrongPillar",
          type: "PEMASUKAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "ASET",
          kategoriTujuanTerdampak: "Hutang Bank",
          targetValue: "Hutang Bank",
        }),
      })
    );
    expect(wrongPillarRes.status).toBe(400);
    expect((await wrongPillarRes.json()).error).toMatch(/tidak cocok/i);

    // c) Kategori tidak terdaftar di KategoriTujuan ditolak
    const unknownCatRes = await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "TestUnknownCat",
          type: "PEMASUKAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Akun Fiktif Tidak Ada",
          logikaPerhitungan: "TIDAK_BERPENGARUH",
          targetValue: "Lainnya",
        }),
      })
    );
    expect(unknownCatRes.status).toBe(400);
    expect((await unknownCatRes.json()).error).toMatch(/tidak ditemukan/i);

    // d) Memakai "Laba (Rugi) Berjalan" di kategoriTujuan atau kategoriTujuanTerdampak ditolak
    const labaUtamaRes = await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "TestLabaUtama",
          type: "PEMASUKAN",
          kategoriNeraca: "EKUITAS",
          kategoriTujuan: "Laba (Rugi) Berjalan",
          logikaPerhitungan: "TIDAK_BERPENGARUH",
          targetValue: "Laba",
        }),
      })
    );
    expect(labaUtamaRes.status).toBe(400);
    expect((await labaUtamaRes.json()).error).toMatch(/Laba \(Rugi\) Berjalan.*read-only/i);

    const labaSekunderRes = await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "TestLabaSekunder",
          type: "PEMASUKAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "EKUITAS",
          kategoriTujuanTerdampak: "Laba (Rugi) Berjalan",
          targetValue: "Laba",
        }),
      })
    );
    expect(labaSekunderRes.status).toBe(400);
    expect((await labaSekunderRes.json()).error).toMatch(/Laba \(Rugi\) Berjalan.*read-only/i);

    // e) PUT /api/rules juga memvalidasi aturan yang sama
    const existingRule = await prisma.categorizationRule.findFirstOrThrow({
      where: { keyword: "Test5A1_RuleCustomKat" },
    });
    const putInvalidRes = await rulesPut(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: existingRule.id,
          keyword: "Test5A1_RuleCustomKat",
          type: "PENGELUARAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "EKUITAS",
          kategoriTujuanTerdampak: "Laba (Rugi) Berjalan",
          targetValue: "Piutang Usaha",
        }),
      })
    );
    expect(putInvalidRes.status).toBe(400);
  });

  it("menghasilkan saldo negatif sebagai pengurang aset untuk Akumulasi Penyusutan Aset Tetap (ASET, saldoNormal KREDIT)", async () => {
    // Unit check
    const rawSaldo = calculateSaldoByNormal("KREDIT", 0, 5000000);
    expect(rawSaldo).toBe(5000000);

    const neracaSaldo = calculateSaldoKategori("ASET", 0, 5000000, "KREDIT");
    expect(neracaSaldo).toBe(-5000000);

    // Integration check dengan JurnalNeraca dan /api/laporan
    await prisma.jurnalNeraca.createMany({
      data: [
        // Aset Tetap Rp 20.000.000 dibiayai Modal Pemilik Rp 20.000.000
        {
          tanggal: new Date(2026, 2, 10),
          kategoriNeraca: "ASET",
          kategoriTujuan: "Aset Tetap",
          nominal: 20000000,
          posisi: "DEBIT",
          jenisEfek: "UTAMA",
          sumber: "ADJUSTMENT",
          deskripsi: "[TEST-5A1] Perolehan Aset",
        },
        {
          tanggal: new Date(2026, 2, 10),
          kategoriNeraca: "EKUITAS",
          kategoriTujuan: "Modal Pemilik",
          nominal: 20000000,
          posisi: "KREDIT",
          jenisEfek: "SEKUNDER",
          sumber: "ADJUSTMENT",
          deskripsi: "[TEST-5A1] Modal Aset",
        },
        // Penyusutan Rp 5.000.000: Dr Modal Pemilik (pengurang ekuitas) / Cr Akumulasi Penyusutan Aset Tetap
        {
          tanggal: new Date(2026, 2, 25),
          kategoriNeraca: "EKUITAS",
          kategoriTujuan: "Modal Pemilik",
          nominal: 5000000,
          posisi: "DEBIT",
          jenisEfek: "UTAMA",
          sumber: "ADJUSTMENT",
          deskripsi: "[TEST-5A1] Beban Penyusutan ke Ekuitas",
        },
        {
          tanggal: new Date(2026, 2, 25),
          kategoriNeraca: "ASET",
          kategoriTujuan: "Akumulasi Penyusutan Aset Tetap",
          nominal: 5000000,
          posisi: "KREDIT",
          jenisEfek: "SEKUNDER",
          sumber: "ADJUSTMENT",
          deskripsi: "[TEST-5A1] Akumulasi Penyusutan",
        },
      ],
    });

    const lapRes = await laporanGet(
      new NextRequest("http://localhost:3000/api/laporan?year=2026&month=2")
    );
    expect(lapRes.status).toBe(200);
    const lapData = await lapRes.json();

    const akumItem = lapData.neraca.asetDariJurnal.find(
      (a: { kategoriTujuan: string }) =>
        a.kategoriTujuan === "Akumulasi Penyusutan Aset Tetap"
    );
    expect(akumItem).toBeDefined();
    expect(akumItem.debit).toBe(0);
    expect(akumItem.kredit).toBe(5000000);
    expect(akumItem.saldo).toBe(-5000000); // Negatif sebagai pengurang aset
    expect(lapData.neraca.totalAsetDariJurnal).toBe(15000000); // 20jt - 5jt
    expect(lapData.neraca.isBalanced).toBe(true);
    expect(lapData.neraca.totalAset).toBe(lapData.neraca.totalPasiva);

    // Bersihkan jurnal penyusutan uji sebelum test berikutnya
    await prisma.jurnalNeraca.deleteMany({
      where: { deskripsi: { startsWith: "[TEST-5A1]" } },
    });
  });

  it("upload transfer IDR ke IDR hanya menyimpan PindahAkun, TIDAK membuat JurnalNeraca, dan TIDAK mengubah arusKas dashboard; beda mata uang ditolak 422", async () => {
    // 1. Cek arusKas dashboard sebelum transfer
    const dashBeforeRes = await dashboardGet(
      new NextRequest("http://localhost:3000/api/dashboard?year=2026&month=2")
    );
    const dashBefore = await dashBeforeRes.json();
    const jurnalCountBefore = await prisma.jurnalNeraca.count();

    // 2. Upload transfer IDR ke IDR
    const csvTransferIdr =
      "Tanggal,Dari Akun,Mata Uang Asal,Ke Akun,Mata Uang Tujuan,Nominal,Catatan\n" +
      "18/03/2026,Bank BCA,IDR,Bank Mandiri,IDR,25.000.000,Transfer internal kas";
    const fdIdr = new FormData();
    fdIdr.append(
      "file",
      new File([csvTransferIdr], "test_5a1_transfer_idr.csv", {
        type: "text/csv",
      })
    );
    fdIdr.append("type", "TRANSFER");

    const upIdrRes = await uploadPost(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: fdIdr,
      })
    );
    expect(upIdrRes.status).toBe(200);

    // Pastikan PindahAkun bertambah 1, tetapi JurnalNeraca TIDAK bertambah
    const jurnalCountAfter = await prisma.jurnalNeraca.count();
    expect(jurnalCountAfter).toBe(jurnalCountBefore);

    // Pastikan arusKas dashboard tidak berubah
    const dashAfterRes = await dashboardGet(
      new NextRequest("http://localhost:3000/api/dashboard?year=2026&month=2")
    );
    const dashAfter = await dashAfterRes.json();
    expect(dashAfter.arusKas).toEqual(dashBefore.arusKas);

    // 3. Upload transfer beda mata uang (USD ke IDR) -> harus ditolak HTTP 422
    const csvTransferCross =
      "Tanggal,Dari Akun,Mata Uang Asal,Ke Akun,Mata Uang Tujuan,Nominal,Catatan\n" +
      "19/03/2026,PayPal USD,USD,Bank BCA,IDR,1000,Konversi valas";
    const fdCross = new FormData();
    fdCross.append(
      "file",
      new File([csvTransferCross], "test_5a1_transfer_usd_idr.csv", {
        type: "text/csv",
      })
    );
    fdCross.append("type", "PINDAH_AKUN");

    const upCrossRes = await uploadPost(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: fdCross,
      })
    );
    expect(upCrossRes.status).toBe(422);
    const crossErr = await upCrossRes.json();
    expect(crossErr.error).toMatch(/mata uang/i);
  });

  it("mengisi kolom sumber (PEMASUKAN/PENGELUARAN) saat upload, menjaga isBalanced kasus lama, dan menguji endpoint rincian transaksi (bulan, kumulatif, paginasi, 404)", async () => {
    // 1. Buat rule Kasus 1 & Kasus 2
    await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "Test5A1_PinjamanBCA",
          type: "PEMASUKAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "LIABILITAS",
          kategoriTujuanTerdampak: "Hutang Bank",
          targetValue: "Hutang Bank",
          priority: 20,
        }),
      })
    );
    await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "Test5A1_BeliMesin",
          type: "PENGELUARAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "ASET",
          kategoriTujuanTerdampak: "Aset Tetap",
          targetValue: "Aset Tetap",
          priority: 20,
        }),
      })
    );

    // 2. Upload Pemasukan (Maret 2026 -> month=2) & Pengeluaran (April 2026 -> month=3)
    const csvPem =
      "Tanggal,Keterangan,Lini Bisnis,Akun Tujuan,Mata Uang,Total,Diterima,Sisa,Status,Jumlah Pembayaran,Catatan\n" +
      "15/03/2026,Test5A1_PinjamanBCA Tahap 1,,Bank BCA,IDR,150.000.000,150.000.000,0,LUNAS,1,Pinjaman";
    const fdPem = new FormData();
    fdPem.append(
      "file",
      new File([csvPem], "test_5a1_pemasukan.csv", { type: "text/csv" })
    );
    fdPem.append("type", "PEMASUKAN");
    const upPem = await uploadPost(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: fdPem,
      })
    );
    expect(upPem.status).toBe(200);

    const csvPeng =
      "Tanggal,Nama,Kategori,Sumber Akun,Mata Uang,Nominal,Catatan\n" +
      "10/04/2026,Test5A1_BeliMesin CNC,,Bank BCA,IDR,15.000.000,Beli mesin";
    const fdPeng = new FormData();
    fdPeng.append(
      "file",
      new File([csvPeng], "test_5a1_pengeluaran.csv", { type: "text/csv" })
    );
    fdPeng.append("type", "PENGELUARAN");
    const upPeng = await uploadPost(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: fdPeng,
      })
    );
    expect(upPeng.status).toBe(200);

    // 3. Cek isBalanced pada laporan April 2026 (kumulatif Kasus 1 + Kasus 2)
    const lapRes = await laporanGet(
      new NextRequest("http://localhost:3000/api/laporan?year=2026&month=3")
    );
    const lapData = await lapRes.json();
    expect(lapData.neraca.isBalanced).toBe(true);
    expect(lapData.neraca.totalAset).toBe(lapData.neraca.totalPasiva);

    // 4. Uji Endpoint Rincian: GET /api/kategori-tujuan/[id]/transaksi
    const kasKat = await prisma.kategoriTujuan.findUniqueOrThrow({
      where: { nama: "Kas Berjalan" },
    });

    // a) Kumulatif seluruh waktu (tanpa year/month)
    const allTimeRes = await kategoriTransaksiGet(
      new NextRequest(
        `http://localhost:3000/api/kategori-tujuan/${kasKat.id}/transaksi`
      ),
      { params: Promise.resolve({ id: kasKat.id }) }
    );
    expect(allTimeRes.status).toBe(200);
    const allTimeData = await allTimeRes.json();
    expect(allTimeData.period.isCumulative).toBe(true);
    expect(allTimeData.pagination.limit).toBe(50);
    expect(allTimeData.pagination.total).toBe(2);
    expect(allTimeData.ringkasan).toEqual({
      totalDebit: 150000000,
      totalKredit: 15000000,
      saldoNormal: "DEBIT",
      saldo: 135000000,
      saldoNeraca: 135000000,
    });
    expect(allTimeData.transaksi[0].sumber).toBe("PENGELUARAN");
    expect(allTimeData.transaksi[1].sumber).toBe("PEMASUKAN");

    // b) Filter bulan Maret 2026 (year=2026&month=2, 0-indexed)
    const marchRes = await kategoriTransaksiGet(
      new NextRequest(
        `http://localhost:3000/api/kategori-tujuan/${kasKat.id}/transaksi?year=2026&month=2`
      ),
      { params: Promise.resolve({ id: kasKat.id }) }
    );
    expect(marchRes.status).toBe(200);
    const marchData = await marchRes.json();
    expect(marchData.pagination.total).toBe(1);
    expect(marchData.ringkasan.totalDebit).toBe(150000000);
    expect(marchData.ringkasan.totalKredit).toBe(0);
    expect(marchData.ringkasan.saldo).toBe(150000000);
    expect(marchData.transaksi[0].sumber).toBe("PEMASUKAN");

    // c) Paginasi limit=1&offset=1
    const pagedRes = await kategoriTransaksiGet(
      new NextRequest(
        `http://localhost:3000/api/kategori-tujuan/${kasKat.id}/transaksi?limit=1&offset=1`
      ),
      { params: Promise.resolve({ id: kasKat.id }) }
    );
    expect(pagedRes.status).toBe(200);
    const pagedData = await pagedRes.json();
    expect(pagedData.pagination).toEqual({ limit: 1, offset: 1, total: 2 });
    expect(pagedData.transaksi).toHaveLength(1);
    expect(pagedData.transaksi[0].sumber).toBe("PEMASUKAN");
    // Ringkasan tetap menghitung total keseluruhan di periode tersebut
    expect(pagedData.ringkasan.saldo).toBe(135000000);

    // d) ID tidak ada -> 404
    const notFoundRes = await kategoriTransaksiGet(
      new NextRequest(
        "http://localhost:3000/api/kategori-tujuan/00000000-0000-0000-0000-000000000000/transaksi"
      ),
      {
        params: Promise.resolve({
          id: "00000000-0000-0000-0000-000000000000",
        }),
      }
    );
    expect(notFoundRes.status).toBe(404);
  });
});

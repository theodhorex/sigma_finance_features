import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { AKUN } from "@/lib/server/jurnal";
import { siapkanUpload, simpanUpload, type KonteksUpload } from "@/lib/server/upload";
import type { AkunRef, RuleLengkap } from "@/lib/server/types";
import { kalkulasiAset, postPenyusutanBulanan } from "@/lib/server/aset";
import { prisma } from "@/lib/prisma";

describe("Pengeluaran beli aset otomatis terdaftar sebagai Aset", () => {
  const KAS: AkunRef = { id: "k-kas", nama: AKUN.KAS, kategoriNeraca: "ASET", saldoNormal: "DEBIT" };
  const ASET_TETAP: AkunRef = { id: "k-aset", nama: AKUN.ASET_TETAP, kategoriNeraca: "ASET", saldoNormal: "DEBIT" };

  const ruleBeliAset: RuleLengkap = {
    id: "rule-1",
    keyword: "beli alat",
    type: "PENGELUARAN",
    targetValue: "Peralatan",
    priority: 10,
    logika: "MENAMBAH_KATEGORI_LAIN",
    tujuan: KAS,
    terdampak: ASET_TETAP,
  };

  const ruleOperasional: RuleLengkap = {
    id: "rule-2",
    keyword: "biaya server",
    type: "PENGELUARAN",
    targetValue: "Operasional IT",
    priority: 5,
    logika: "TIDAK_BERPENGARUH",
    tujuan: KAS,
    terdampak: null,
  };

  const akunMap = new Map<string, AkunRef>([
    [AKUN.KAS, KAS],
    [AKUN.ASET_TETAP, ASET_TETAP],
  ]);

  const buatKonteks = (ada: Set<string> = new Set()): KonteksUpload => ({
    rules: [ruleBeliAset, ruleOperasional],
    akunByNama: akunMap,
    usdRate: 16000,
    sekarang: new Date("2026-10-21T00:00:00.000Z"),
    fingerprintAda: async () => ada,
    kodeAsetAda: async () => new Set(),
  });

  it("RED: siapkanUpload cabang PENGELUARAN menyiapkan Aset saat rule adalah Aset Tetap MENAMBAH_KATEGORI_LAIN", async () => {
    const csv = Buffer.from(
      "Tanggal,Nama,No Referensi,Kategori,Sumber Akun,Mata Uang,Nominal\n" +
      "15/10/2026,Beli alat A,REF-12345,,BCA,IDR,15000000\n"
    );

    const hasil = await siapkanUpload("PENGELUARAN", csv, buatKonteks());

    expect(hasil.totalRows).toBe(1);
    expect(hasil.rows).toHaveLength(1);
    expect(hasil.asetDidaftarkan).toBe(1);

    const baris = hasil.rows[0];
    expect(baris.data.nama).toBe("Beli alat A");
    expect(baris.data.nominal).toBe(15000000);

    // Pastikan aset terdaftar dengan atribut yang tepat
    expect(baris.aset).toBeDefined();
    const aset = baris.aset as Record<string, unknown>;
    expect(aset.namaAset).toBe("Beli alat A");
    expect(aset.hargaBeli).toBe(15000000);
    expect(aset.tahunPembelian).toBeInstanceOf(Date);
    expect((aset.tahunPembelian as Date).toISOString().slice(0, 10)).toBe("2026-10-15");
    expect(aset.umurEkonomisThn).toBeNull();
    expect(aset.nilaiResidu).toBeNull();
    expect(aset.kode).toBeNull();
    expect(aset.keterangan).toBe("Dibeli lewat pengeluaran REF-12345");
    expect(aset.pengeluaranId).toBe(baris.id);

    // TANPA jadwal penyusutan dan TANPA jurnal tambahan
    expect(baris.penyusutan).toEqual([]);
    expect(baris.groups).toHaveLength(1);

    // Jurnal seimbang: Kredit Kas Berjalan 15M, Debit Aset Tetap 15M
    const g = baris.groups[0];
    expect(g.lines).toHaveLength(2);
    const kreditKas = g.lines.find((l) => l.akun === AKUN.KAS);
    const debitAset = g.lines.find((l) => l.akun === AKUN.ASET_TETAP);
    expect(kreditKas).toMatchObject({ posisi: "KREDIT", nominal: 15000000 });
    expect(debitAset).toMatchObject({ posisi: "DEBIT", nominal: 15000000 });

    // Saldo Aset Tetap naik HANYA sekali (dari baris SEKUNDER jurnal pengeluaran)
    const totalDebitAset = g.lines
      .filter((l) => l.akun === AKUN.ASET_TETAP && l.posisi === "DEBIT")
      .reduce((s, l) => s + l.nominal, 0);
    expect(totalDebitAset).toBe(15000000);

    // Status di /aset-bersih adalah BELUM_LENGKAP
    const statusAset = kalkulasiAset({
      hargaBeli: Number(aset.hargaBeli),
      nilaiResidu: aset.nilaiResidu as number | null,
      umurEkonomisThn: aset.umurEkonomisThn as number | null,
      tahunPembelian: aset.tahunPembelian as Date,
    });
    expect(statusAset.status).toBe("BELUM_LENGKAP");
    expect(statusAset.isComplete).toBe(false);
    expect(statusAset.nilaiBuku).toBe(15000000);
  });

  it("fallback keterangan jika noReferensi kosong menggunakan id pengeluaran", async () => {
    const csv = Buffer.from(
      "Tanggal,Nama,Kategori,Sumber Akun,Mata Uang,Nominal\n" +
      "15/10/2026,Beli alat B,,BCA,IDR,5000000\n"
    );

    const hasil = await siapkanUpload("PENGELUARAN", csv, buatKonteks());
    expect(hasil.rows).toHaveLength(1);
    const baris = hasil.rows[0];
    expect(baris.aset).toBeDefined();
    const aset = baris.aset as Record<string, unknown>;
    expect(aset.keterangan).toBe(`Dibeli lewat pengeluaran ${baris.id}`);
  });

  it("baris pengeluaran tanpa rule aset TIDAK membuat aset", async () => {
    const csv = Buffer.from(
      "Tanggal,Nama,Kategori,Sumber Akun,Mata Uang,Nominal\n" +
      "16/10/2026,Biaya Server Bulanan,,BCA,IDR,2000000\n"
    );

    const hasil = await siapkanUpload("PENGELUARAN", csv, buatKonteks());
    expect(hasil.rows).toHaveLength(1);
    expect(hasil.asetDidaftarkan).toBe(0);
    expect(hasil.rows[0].aset).toBeUndefined();
  });

  it("upload ulang file yang sama terdeteksi duplikat dan tidak membuat aset kedua", async () => {
    const csv = Buffer.from(
      "Tanggal,Nama,No Referensi,Kategori,Sumber Akun,Mata Uang,Nominal\n" +
      "15/10/2026,Beli alat A,REF-12345,,BCA,IDR,15000000\n"
    );

    const pertama = await siapkanUpload("PENGELUARAN", csv, buatKonteks());
    expect(pertama.rows).toHaveLength(1);
    expect(pertama.asetDidaftarkan).toBe(1);

    const fp = new Set([pertama.rows[0].data.fingerprint as string]);
    const kedua = await siapkanUpload("PENGELUARAN", csv, buatKonteks(fp));

    expect(kedua.duplikat).toHaveLength(1);
    expect(kedua.rows).toHaveLength(0);
    expect(kedua.asetDidaftarkan).toBe(0);
  });

  it("simpanUpload menyimpan Pengeluaran dan Aset dalam transaksi yang sama dan mengembalikan asetDidaftarkan", async () => {
    const csv = Buffer.from(
      "Tanggal,Nama,No Referensi,Kategori,Sumber Akun,Mata Uang,Nominal\n" +
      "15/10/2026,Beli alat A,REF-12345,,BCA,IDR,15000000\n"
    );

    const hasil = await siapkanUpload("PENGELUARAN", csv, buatKonteks());

    const savedPengeluaran: unknown[] = [];
    const savedAset: unknown[] = [];
    const savedJurnal: unknown[] = [];

    const mockDb = {
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          uploadBatch: {
            create: vi.fn(),
            update: vi.fn(),
          },
          pengeluaran: {
            createMany: vi.fn(async ({ data }: { data: unknown[] }) => {
              savedPengeluaran.push(...data);
              return { count: data.length };
            }),
          },
          aset: {
            createMany: vi.fn(async ({ data }: { data: unknown[] }) => {
              savedAset.push(...data);
              return { count: data.length };
            }),
          },
          penyusutanAset: {
            createMany: vi.fn(),
          },
          jurnalNeraca: {
            createMany: vi.fn(async ({ data }: { data: unknown[] }) => {
              savedJurnal.push(...data);
              return { count: data.length };
            }),
          },
        };
        return cb(tx);
      }),
    };

    const simpan = await simpanUpload(mockDb as never, "pengeluaran.csv", hasil, akunMap);

    expect(simpan.status).toBe("PROCESSED");
    expect(simpan.successRows).toBe(1);
    expect(simpan.asetDidaftarkan).toBe(1);
    expect(savedPengeluaran).toHaveLength(1);
    expect(savedAset).toHaveLength(1);

    const aset = savedAset[0] as Record<string, unknown>;
    expect(aset.namaAset).toBe("Beli alat A");
    expect(aset.hargaBeli).toBe(15000000);
    expect(aset.pengeluaranId).toBe(hasil.rows[0].id);
    expect(aset.uploadBatchId).toBe(simpan.batchId);
  });

  it("aset yang berasal dari pengeluaran bisa disusutkan setelah umur dan residu diisi tanpa mengubah saldo Aset Tetap", async () => {
    // Simulasi aset yang berasal dari pengeluaran
    const asetDariPengeluaran = {
      id: "aset-alat-1",
      namaAset: "Beli alat A",
      hargaBeli: 15_000_000,
      nilaiResidu: null,
      umurEkonomisThn: null,
      tahunPembelian: new Date("2026-01-01T00:00:00.000Z"),
      pengeluaranId: "peng-1",
    };

    // Saat belum diisi umur/residu: status BELUM_LENGKAP
    const awal = kalkulasiAset({
      hargaBeli: asetDariPengeluaran.hargaBeli,
      nilaiResidu: asetDariPengeluaran.nilaiResidu,
      umurEkonomisThn: asetDariPengeluaran.umurEkonomisThn,
      tahunPembelian: asetDariPengeluaran.tahunPembelian,
    });
    expect(awal.status).toBe("BELUM_LENGKAP");
    expect(awal.isComplete).toBe(false);

    // Setelah diisi umur = 5 thn (60 bln), residu = 1.500.000 -> basis 13.500.000, susut/bln = 225.000
    const asetDiperbarui = {
      ...asetDariPengeluaran,
      umurEkonomisThn: 5,
      nilaiResidu: 1_500_000,
    };

    const targetDate = new Date("2026-10-15T00:00:00.000Z");
    const sesudah = kalkulasiAset(
      {
        hargaBeli: asetDiperbarui.hargaBeli,
        nilaiResidu: asetDiperbarui.nilaiResidu,
        umurEkonomisThn: asetDiperbarui.umurEkonomisThn,
        tahunPembelian: asetDiperbarui.tahunPembelian,
      },
      targetDate
    );
    expect(sesudah.status).toBe("AKTIF");
    expect(sesudah.isComplete).toBe(true);
    expect(sesudah.depresiasiBulanan).toBe(225_000);

    // Sekarang jalankan postPenyusutanBulanan untuk aset ini
    const createdPenyusutan: unknown[] = [];
    const createdJurnal: Array<{ nominal: number; posisi: string; kategoriTujuanId: string }> = [];

    (prisma as unknown as { $transaction: unknown }).$transaction = vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        kategoriTujuan: {
          findMany: vi.fn(async () => [
            { id: "kt-susut", nama: AKUN.AKUMULASI, kategoriNeraca: "ASET", saldoNormal: "KREDIT" },
            { id: "kt-modal", nama: AKUN.MODAL, kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" },
          ]),
        },
        aset: {
          findMany: vi.fn(async () => [asetDiperbarui]),
        },
        penyusutanAset: {
          findMany: vi.fn(async () => []),
          deleteMany: vi.fn(async () => ({ count: 0 })),
          create: vi.fn(async ({ data }: { data: unknown }) => {
            createdPenyusutan.push(data);
            return data;
          }),
        },
        jurnalNeraca: {
          deleteMany: vi.fn(async () => ({ count: 0 })),
          createMany: vi.fn(async ({ data }: { data: Array<{ nominal: number; posisi: string; kategoriTujuanId: string }> }) => {
            createdJurnal.push(...data);
            return { count: data.length };
          }),
        },
      };
      return cb(tx);
    });

    const res = await postPenyusutanBulanan(2026, 9); // Oktober 2026 (index 9)
    expect(res.success).toBe(true);
    expect(res.postedCount).toBe(1);
    expect(res.nominal).toBe(225_000);
    expect(res.jurnal).toBe(2);

    expect(createdPenyusutan).toHaveLength(1);
    expect(createdJurnal).toHaveLength(2);

    // Jurnal harus Kredit Akumulasi Penyusutan & Debit Modal Pemilik
    const kreditAkumulasi = createdJurnal.find((j) => j.posisi === "KREDIT");
    const debitModal = createdJurnal.find((j) => j.posisi === "DEBIT");

    expect(kreditAkumulasi).toBeDefined();
    expect(debitModal).toBeDefined();
    expect(kreditAkumulasi?.nominal).toBe(225_000);
    expect(debitModal?.nominal).toBe(225_000);

    // Pastikan tidak ada jurnal yang memodifikasi Aset Tetap
    const jurnalAsetTetap = createdJurnal.find((j) => j.kategoriTujuanId === "kt-aset");
    expect(jurnalAsetTetap).toBeUndefined();
  });
});

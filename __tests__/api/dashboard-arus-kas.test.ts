import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { POST as rulesPost } from "@/app/api/rules/route";
import { POST as uploadPost } from "@/app/api/upload/route";
import { GET as dashboardGet } from "@/app/api/dashboard/route";

async function cleanTestData() {
  const oldBatches = await prisma.uploadBatch.findMany({
    where: {
      filename: { in: ["pemasukan_pinjaman.csv", "pengeluaran_alat.csv"] },
    },
  });
  for (const b of oldBatches) {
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
    await prisma.uploadBatch.delete({ where: { id: b.id } });
  }

  await prisma.categorizationRule.deleteMany({
    where: { keyword: { in: ["Pinjaman Modal BCA", "Mesin Laser Cutting"] } },
  });

  await prisma.jurnalNeraca.deleteMany({
    where: {
      OR: [
        { deskripsi: { contains: "Pinjaman Modal BCA" } },
        { deskripsi: { contains: "Laser Cutting" } },
      ],
    },
  });
}

describe("Dashboard Arus Kas Integration & Teardown Verification", () => {
  let countBefore = { jurnalCount: 0, pemasukanCount: 0, pengeluaranCount: 0 };

  beforeAll(async () => {
    await cleanTestData();

    const [jurnalCount, pemasukanCount, pengeluaranCount] = await Promise.all([
      prisma.jurnalNeraca.count(),
      prisma.pemasukan.count(),
      prisma.pengeluaran.count(),
    ]);
    countBefore = { jurnalCount, pemasukanCount, pengeluaranCount };
  });

  it("Kasus 1: Pinjaman Modal Bank BCA Rp150.000.000", async () => {
    await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "Pinjaman Modal BCA",
          type: "PEMASUKAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "LIABILITAS",
          kategoriTujuanTerdampak: "Hutang Bank",
          targetValue: "Hutang Bank",
          priority: 10,
        }),
      })
    );

    const csvPemasukan =
      "Tanggal,Keterangan,Lini Bisnis,Akun Tujuan,Mata Uang,Total,Diterima,Sisa,Status,Jumlah Pembayaran,Catatan\n" +
      "15/03/2026,Pencairan Pinjaman Modal BCA Kantor,,Bank BCA,IDR,150.000.000,150.000.000,0,LUNAS,1,Kredit modal kerja";
    const formData = new FormData();
    formData.append(
      "file",
      new File([csvPemasukan], "pemasukan_pinjaman.csv", { type: "text/csv" })
    );
    formData.append("type", "PEMASUKAN");
    await uploadPost(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: formData,
      })
    );

    const res = await dashboardGet(
      new NextRequest("http://localhost:3000/api/dashboard?year=2026&month=2")
    );
    const data = await res.json();

    expect(data.pemasukan.count).toBe(0);
    expect(data.net).toBe(0);
    expect(data.arusKas.penerimaanKas).toBe(150000000);
    expect(data.arusKas.pengeluaranKas).toBe(0);
    expect(data.arusKas.arusKasBersih).toBe(150000000);
    expect(data.arusKas.saldoKas).toBe(150000000);
    expect(data.kasBerjalanDariJurnal).toBe(150000000);
  });

  it("Kasus 2: Pengadaan Mesin Laser Cutting Rp15.000.000 (Standalone)", async () => {
    const batch1 = await prisma.uploadBatch.findFirst({
      where: { filename: "pemasukan_pinjaman.csv" },
    });
    if (batch1) {
      await prisma.jurnalNeraca.deleteMany({
        where: { pemasukan: { uploadBatchId: batch1.id } },
      });
      await prisma.pemasukan.deleteMany({ where: { uploadBatchId: batch1.id } });
      await prisma.uploadBatch.delete({ where: { id: batch1.id } });
    }

    await rulesPost(
      new NextRequest("http://localhost:3000/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keyword: "Mesin Laser Cutting",
          type: "PENGELUARAN",
          kategoriNeraca: "ASET",
          kategoriTujuan: "Kas Berjalan",
          logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
          kategoriNeracaTerdampak: "ASET",
          kategoriTujuanTerdampak: "Aset Tetap",
          targetValue: "Aset Tetap",
          priority: 10,
        }),
      })
    );

    const csvPengeluaran =
      "Tanggal,Nama,Kategori,Sumber Akun,Mata Uang,Nominal,Catatan\n" +
      "20/03/2026,Beli Mesin Laser Cutting Fiber,,Bank BCA,IDR,15.000.000,Pengadaan alat produksi";
    const formData = new FormData();
    formData.append(
      "file",
      new File([csvPengeluaran], "pengeluaran_alat.csv", { type: "text/csv" })
    );
    formData.append("type", "PENGELUARAN");
    await uploadPost(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: formData,
      })
    );

    const res = await dashboardGet(
      new NextRequest("http://localhost:3000/api/dashboard?year=2026&month=2")
    );
    const data = await res.json();

    expect(data.pengeluaran.count).toBe(0);
    expect(data.net).toBe(0);
    expect(data.arusKas.penerimaanKas).toBe(0);
    expect(data.arusKas.pengeluaranKas).toBe(15000000);
    expect(data.arusKas.arusKasBersih).toBe(-15000000);
    expect(data.arusKas.saldoKas).toBe(-15000000);
    expect(data.kasBerjalanDariJurnal).toBe(-15000000);
  });

  it("Kasus 1 + 2: Kumulatif", async () => {
    const csvPemasukan =
      "Tanggal,Keterangan,Lini Bisnis,Akun Tujuan,Mata Uang,Total,Diterima,Sisa,Status,Jumlah Pembayaran,Catatan\n" +
      "15/03/2026,Pencairan Pinjaman Modal BCA Kantor,,Bank BCA,IDR,150.000.000,150.000.000,0,LUNAS,1,Kredit modal kerja";
    const formData = new FormData();
    formData.append(
      "file",
      new File([csvPemasukan], "pemasukan_pinjaman.csv", { type: "text/csv" })
    );
    formData.append("type", "PEMASUKAN");
    await uploadPost(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: formData,
      })
    );

    const res = await dashboardGet(
      new NextRequest("http://localhost:3000/api/dashboard?year=2026&month=2")
    );
    const data = await res.json();

    expect(data.pemasukan.count).toBe(0);
    expect(data.pengeluaran.count).toBe(0);
    expect(data.net).toBe(0);
    expect(data.arusKas.penerimaanKas).toBe(150000000);
    expect(data.arusKas.pengeluaranKas).toBe(15000000);
    expect(data.arusKas.arusKasBersih).toBe(135000000);
    expect(data.arusKas.saldoKas).toBe(135000000);
    expect(data.kasBerjalanDariJurnal).toBe(135000000);
  });

  afterAll(async () => {
    await cleanTestData();

    const [jurnalCount, pemasukanCount, pengeluaranCount] = await Promise.all([
      prisma.jurnalNeraca.count(),
      prisma.pemasukan.count(),
      prisma.pengeluaran.count(),
    ]);
    expect(jurnalCount).toBe(countBefore.jurnalCount);
    expect(pemasukanCount).toBe(countBefore.pemasukanCount);
    expect(pengeluaranCount).toBe(countBefore.pengeluaranCount);
  });
});

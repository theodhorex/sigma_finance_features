import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hitungLabaDitahan } from "@/lib/laporan";

const FILE = "laba-ditahan-test.csv";

async function bersihkan() {
  const batches = await prisma.uploadBatch.findMany({ where: { filename: FILE } });
  for (const b of batches) {
    await prisma.jurnalNeraca.deleteMany({
      where: { OR: [{ pemasukan: { uploadBatchId: b.id } }, { pengeluaran: { uploadBatchId: b.id } }] },
    });
    await prisma.pemasukan.deleteMany({ where: { uploadBatchId: b.id } });
    await prisma.pengeluaran.deleteMany({ where: { uploadBatchId: b.id } });
    await prisma.uploadBatch.delete({ where: { id: b.id } });
  }
}

describe("hitungLabaDitahan", () => {
  beforeAll(async () => {
    await bersihkan();
    const batch = await prisma.uploadBatch.create({
      data: { filename: FILE, type: "PEMASUKAN", status: "PROCESSED", totalRows: 3 },
    });
    const mk = (hari: number) => new Date(2099, 0, hari, 12);
    const mkPemasukan = (hari: number, total: number) =>
      prisma.pemasukan.create({
        data: {
          tanggal: mk(hari), keterangan: "uji", liniBisnis: "Uji", akunTujuan: "Kas", mataUang: "IDR",
          total, diterima: total, sisa: 0, status: "LUNAS", uploadBatchId: batch.id,
        },
      });

    const gaji = await mkPemasukan(5, 100);
    const pinjaman = await mkPemasukan(6, 50);
    const beban = await prisma.pengeluaran.create({
      data: { tanggal: mk(10), nama: "uji", kategori: "Uji", sumberAkun: "Kas", mataUang: "IDR", nominal: 30, uploadBatchId: batch.id },
    });

    const j = (over: Partial<Prisma.JurnalNeracaCreateManyInput> & Pick<Prisma.JurnalNeracaCreateManyInput, "tanggal" | "nominal" | "posisi">): Prisma.JurnalNeracaCreateManyInput => ({
      kategoriNeraca: "ASET" as const, kategoriTujuan: "Kas Berjalan", jenisEfek: "UTAMA" as const, ...over,
    });
    await prisma.jurnalNeraca.createMany({
      data: [
        j({ tanggal: mk(5), nominal: 100, posisi: "DEBIT", sumber: "PEMASUKAN", pemasukanId: gaji.id }),
        j({ tanggal: mk(6), nominal: 50, posisi: "DEBIT", sumber: "PEMASUKAN", pemasukanId: pinjaman.id }),
        j({
          tanggal: mk(6), nominal: 50, posisi: "KREDIT", sumber: "PEMASUKAN", pemasukanId: pinjaman.id,
          kategoriNeraca: "LIABILITAS", kategoriTujuan: "Hutang Bank", jenisEfek: "SEKUNDER",
        }),
        j({ tanggal: mk(10), nominal: 30, posisi: "KREDIT", sumber: "PENGELUARAN", pengeluaranId: beban.id }),
      ],
    });
  });

  afterAll(bersihkan);

  it("menjumlahkan laba operasional dan mengabaikan mutasi neraca (pinjaman)", async () => {
    const sebelum = await hitungLabaDitahan(new Date(2099, 0, 1));
    const sesudah = await hitungLabaDitahan(new Date(2099, 1, 1));
    expect(sesudah - sebelum).toBeCloseTo(70, 2);
  });

  it("tidak menghitung transaksi pada bulan yang sama atau setelahnya", async () => {
    const a = await hitungLabaDitahan(new Date(2099, 0, 1));
    const b = await hitungLabaDitahan(new Date(2099, 0, 7));
    expect(b - a).toBeCloseTo(100, 2);
  });
});

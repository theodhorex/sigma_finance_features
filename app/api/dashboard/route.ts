import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function monthRange(year: number, month: number) {
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
  return { gte: start, lte: end };
}

function calcNilaiBuku(
  hargaBeli: number,
  nilaiResidu: number,
  umurThn: number,
  tahunPembelian: Date
): number {
  const now = new Date();
  const bulanBerjalan =
    (now.getFullYear() - tahunPembelian.getFullYear()) * 12 +
    (now.getMonth() - tahunPembelian.getMonth());
  const umurBulan = umurThn * 12;
  const depBulanan = (hargaBeli - nilaiResidu) / umurBulan;
  const nilaiBuku = hargaBeli - depBulanan * Math.min(bulanBerjalan, umurBulan);
  return Math.max(nilaiResidu, nilaiBuku);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth())); // 0-indexed

  const range = monthRange(year, month);

  // ── Aggregate pemasukan bulan ini ──────────────────────
  const [pemasukanAgg, pengeluaranAgg, allAset] = await Promise.all([
    prisma.pemasukan.aggregate({
      _sum: { diterima: true, total: true, sisa: true },
      _count: { id: true },
      where: { tanggal: range },
    }),
    prisma.pengeluaran.aggregate({
      _sum: { nominal: true },
      _count: { id: true },
      where: { tanggal: range },
    }),
    prisma.aset.findMany({
      select: {
        hargaBeli: true,
        nilaiResidu: true,
        umurEkonomisThn: true,
        tahunPembelian: true,
      },
    }),
  ]);

  // ── Top 5 kategori pengeluaran bulan ini ───────────────
  const pengeluaranPerKategori = await prisma.pengeluaran.groupBy({
    by: ["kategori"],
    _sum: { nominal: true },
    _count: { id: true },
    where: { tanggal: range },
    orderBy: { _sum: { nominal: "desc" } },
    take: 5,
  });

  // ── Hitung nilai buku semua aset ───────────────────────
  const totalNilaiBuku = allAset.reduce((acc, a) => {
    return (
      acc +
      calcNilaiBuku(
        Number(a.hargaBeli),
        Number(a.nilaiResidu),
        a.umurEkonomisThn,
        new Date(a.tahunPembelian)
      )
    );
  }, 0);

  const totalPemasukan = Number(pemasukanAgg._sum.diterima ?? 0);
  const totalPengeluaran = Number(pengeluaranAgg._sum.nominal ?? 0);

  return NextResponse.json({
    period: { year, month },
    pemasukan: {
      total: totalPemasukan,
      totalInvoiced: Number(pemasukanAgg._sum.total ?? 0),
      totalSisa: Number(pemasukanAgg._sum.sisa ?? 0),
      count: pemasukanAgg._count.id,
    },
    pengeluaran: {
      total: totalPengeluaran,
      count: pengeluaranAgg._count.id,
      byKategori: pengeluaranPerKategori.map((k) => ({
        kategori: k.kategori,
        total: Number(k._sum.nominal ?? 0),
        count: k._count.id,
      })),
    },
    net: totalPemasukan - totalPengeluaran,
    aset: {
      count: allAset.length,
      totalNilaiBuku,
    },
  });
}

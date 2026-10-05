import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getExchangeRate } from "@/lib/exchangeRate";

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
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));

  const range = monthRange(year, month);
  const usdRate = await getExchangeRate("USD", "IDR");

  const [pemasukanAgg, pengeluaranAgg, pemasukanCount, pengeluaranCount, allAset, pengeluaranPerKategori] = await Promise.all([
    prisma.pemasukan.groupBy({
      by: ["mataUang"],
      _sum: { diterima: true, total: true, sisa: true },
      where: { tanggal: range },
    }),
    prisma.pengeluaran.groupBy({
      by: ["mataUang"],
      _sum: { nominal: true },
      where: { tanggal: range },
    }),
    prisma.pemasukan.count({ where: { tanggal: range } }),
    prisma.pengeluaran.count({ where: { tanggal: range } }),
    prisma.aset.findMany({
      select: { hargaBeli: true, nilaiResidu: true, umurEkonomisThn: true, tahunPembelian: true },
    }),
    prisma.pengeluaran.groupBy({
      by: ["kategori"],
      _sum: { nominal: true },
      _count: { id: true },
      where: { tanggal: range },
      orderBy: { _sum: { nominal: "desc" } },
      take: 5,
    }),
  ]);

  // ── Hitung nilai buku semua aset ───────────────────────
  const totalNilaiBuku = allAset.reduce((acc, a) => {
    return acc + calcNilaiBuku(Number(a.hargaBeli), Number(a.nilaiResidu), a.umurEkonomisThn, new Date(a.tahunPembelian));
  }, 0);

  let totalInvoiced = 0, totalDiterima = 0, totalSisa = 0;
  for (const p of pemasukanAgg) {
    const rate = p.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    totalInvoiced += Number(p._sum.total || 0) * rate;
    totalDiterima += Number(p._sum.diterima || 0) * rate;
    totalSisa += Number(p._sum.sisa || 0) * rate;
  }

  let totalPengeluaran = 0;
  for (const p of pengeluaranAgg) {
    const rate = p.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    totalPengeluaran += Number(p._sum.nominal || 0) * rate;
  }

  return NextResponse.json({
    period: { year, month },
    pemasukan: {
      total: totalDiterima,
      totalInvoiced,
      totalSisa,
      count: pemasukanCount,
    },
    pengeluaran: {
      total: totalPengeluaran,
      count: pengeluaranCount,
      byKategori: pengeluaranPerKategori.map((k) => ({
        kategori: k.kategori,
        total: Number(k._sum.nominal ?? 0),
        count: k._count.id,
      })),
    },
    net: totalDiterima - totalPengeluaran,
    aset: { count: allAset.length, totalNilaiBuku },
  });
}


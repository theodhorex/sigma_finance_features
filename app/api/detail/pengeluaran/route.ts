import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now   = new Date();
  const year  = parseInt(searchParams.get("year")  ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));
  const page  = Math.max(1, parseInt(searchParams.get("page")  ?? "1"));
  const limit = Math.min(100, parseInt(searchParams.get("limit") ?? "25"));
  const skip  = (page - 1) * limit;

  const q              = searchParams.get("q")          ?? "";
  const kategoriFilter   = searchParams.get("kategori")   ?? "";
  const sumberAkunFilter = searchParams.get("sumberAkun") ?? "";
  const mataUangFilter   = searchParams.get("mataUang")   ?? "";
  const isSuggest        = searchParams.get("suggest") === "1";

  const range = {
    gte: new Date(year, month, 1),
    lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
  };

  const where: Record<string, unknown> = { tanggal: range };
  if (kategoriFilter)   where.kategori   = kategoriFilter;
  if (sumberAkunFilter) where.sumberAkun = sumberAkunFilter;
  if (mataUangFilter)   where.mataUang   = mataUangFilter;
  if (q) where.nama = { contains: q };

  // Mode suggest untuk autocomplete
  if (isSuggest && q) {
    const suggestions = await prisma.pengeluaran.findMany({
      where,
      select: { nama: true },
      distinct: ["nama"],
      orderBy: { nama: "asc" },
      take: 8,
    });
    return NextResponse.json({ suggestions: suggestions.map((r) => r.nama) });
  }

  const [rows, total, agg, allKategori, allSumberAkun, allMataUang] = await Promise.all([
    prisma.pengeluaran.findMany({
      where,
      orderBy: { tanggal: "asc" },
      skip,
      take: limit,
    }),
    prisma.pengeluaran.count({ where }),
    prisma.pengeluaran.aggregate({
      _sum: { nominal: true },
      where,
    }),
    // Opsi unik untuk dropdown (dari bulan/tahun tanpa filter lain)
    prisma.pengeluaran.findMany({
      where: { tanggal: range },
      select: { kategori: true },
      distinct: ["kategori"],
      orderBy: { kategori: "asc" },
    }),
    prisma.pengeluaran.findMany({
      where: { tanggal: range },
      select: { sumberAkun: true },
      distinct: ["sumberAkun"],
      orderBy: { sumberAkun: "asc" },
    }),
    prisma.pengeluaran.findMany({
      where: { tanggal: range },
      select: { mataUang: true },
      distinct: ["mataUang"],
      orderBy: { mataUang: "asc" },
    }),
  ]);

  return NextResponse.json({
    data: rows,
    meta: {
      total,
      page,
      limit,
      totalPages:   Math.ceil(total / limit),
      totalNominal: Number(agg._sum.nominal ?? 0),
    },
    options: {
      kategori:   allKategori.map((r)   => r.kategori).filter(Boolean),
      sumberAkun: allSumberAkun.map((r) => r.sumberAkun).filter(Boolean),
      mataUang:   allMataUang.map((r)   => r.mataUang).filter(Boolean),
    },
  });
}

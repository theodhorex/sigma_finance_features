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

  const q              = searchParams.get("q")              ?? "";
  const liniBisnisFilter = searchParams.get("liniBisnis")   ?? "";
  const akunTujuanFilter = searchParams.get("akunTujuan")   ?? "";
  const mataUangFilter   = searchParams.get("mataUang")     ?? "";
  const isSuggest        = searchParams.get("suggest") === "1";

  const range = {
    gte: new Date(year, month, 1),
    lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
  };

  const where: Record<string, unknown> = { tanggal: range };
  if (liniBisnisFilter) where.liniBisnis = liniBisnisFilter;
  if (akunTujuanFilter) where.akunTujuan = akunTujuanFilter;
  if (mataUangFilter)   where.mataUang   = mataUangFilter;
  if (q) where.keterangan = { contains: q };

  // Mode suggest — untuk autocomplete dropdown
  if (isSuggest && q) {
    const suggestions = await prisma.pemasukan.findMany({
      where,
      select: { keterangan: true },
      distinct: ["keterangan"],
      orderBy: { keterangan: "asc" },
      take: 8,
    });
    return NextResponse.json({ suggestions: suggestions.map((r) => r.keterangan) });
  }

  const [rows, total, agg, allLiniBisnis, allAkunTujuan, allMataUang] = await Promise.all([
    prisma.pemasukan.findMany({ where, orderBy: { tanggal: "asc" }, skip, take: limit }),
    prisma.pemasukan.count({ where }),
    prisma.pemasukan.aggregate({ _sum: { total: true, diterima: true, sisa: true }, where }),
    prisma.pemasukan.findMany({ where: { tanggal: range }, select: { liniBisnis: true }, distinct: ["liniBisnis"], orderBy: { liniBisnis: "asc" } }),
    prisma.pemasukan.findMany({ where: { tanggal: range }, select: { akunTujuan: true }, distinct: ["akunTujuan"], orderBy: { akunTujuan: "asc" } }),
    prisma.pemasukan.findMany({ where: { tanggal: range }, select: { mataUang: true }, distinct: ["mataUang"], orderBy: { mataUang: "asc" } }),
  ]);

  return NextResponse.json({
    data: rows,
    meta: {
      total, page, limit,
      totalPages:    Math.ceil(total / limit),
      totalInvoiced: Number(agg._sum.total    ?? 0),
      totalDiterima: Number(agg._sum.diterima ?? 0),
      totalSisa:     Number(agg._sum.sisa     ?? 0),
    },
    options: {
      liniBisnis: allLiniBisnis.map((r) => r.liniBisnis).filter(Boolean),
      akunTujuan: allAkunTujuan.map((r) => r.akunTujuan).filter(Boolean),
      mataUang:   allMataUang.map((r)   => r.mataUang).filter(Boolean),
    },
  });
}

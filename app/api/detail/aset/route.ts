import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function calcNilaiBuku(hargaBeli: number, nilaiResidu: number, umurThn: number, tahunPembelian: Date) {
  const now = new Date();
  const bulan = (now.getFullYear() - tahunPembelian.getFullYear()) * 12 + (now.getMonth() - tahunPembelian.getMonth());
  const umurBulan = umurThn * 12;
  return Math.max(nilaiResidu, hargaBeli - ((hargaBeli - nilaiResidu) / umurBulan) * Math.min(bulan, umurBulan));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const year  = searchParams.get("year") ? parseInt(searchParams.get("year")!) : null;
  const page  = Math.max(1, parseInt(searchParams.get("page")  ?? "1"));
  const limit = Math.min(100, parseInt(searchParams.get("limit") ?? "25"));
  const skip  = (page - 1) * limit;
  const q         = searchParams.get("q")       ?? "";
  const isSuggest = searchParams.get("suggest") === "1";

  const where: Record<string, unknown> = year
    ? { tahunPembelian: { gte: new Date(year, 0, 1), lte: new Date(year, 11, 31, 23, 59, 59) } }
    : {};
  if (q) where.namaAset = { contains: q };

  // Mode suggest untuk autocomplete
  if (isSuggest && q) {
    const suggestions = await prisma.aset.findMany({
      where,
      select: { namaAset: true },
      distinct: ["namaAset"],
      orderBy: { namaAset: "asc" },
      take: 8,
    });
    return NextResponse.json({ suggestions: suggestions.map((r) => r.namaAset) });
  }

  const [rows, total] = await Promise.all([
    prisma.aset.findMany({ where, orderBy: { namaAset: "asc" }, skip, take: limit }),
    prisma.aset.count({ where }),
  ]);

  const enriched = rows.map((a) => {
    const nilaiBuku = calcNilaiBuku(Number(a.hargaBeli), Number(a.nilaiResidu), a.umurEkonomisThn, new Date(a.tahunPembelian));
    return { ...a, hargaBeli: Number(a.hargaBeli), nilaiResidu: Number(a.nilaiResidu), nilaiBuku };
  });

  const totalNilaiBuku = enriched.reduce((s, a) => s + a.nilaiBuku, 0);
  const totalHargaBeli = enriched.reduce((s, a) => s + a.hargaBeli, 0);

  return NextResponse.json({
    data: enriched,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit), totalNilaiBuku, totalHargaBeli },
  });
}

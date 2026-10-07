import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.max(1, parseInt(searchParams.get("limit") ?? "25", 10));
    const skip = (page - 1) * limit;

    const year = searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : null;
    const month = searchParams.get("month") !== null && searchParams.get("month") !== ""
      ? parseInt(searchParams.get("month")!, 10)
      : null;

    const dariAkun = searchParams.get("dariAkun") || null;
    const keAkun = searchParams.get("keAkun") || null;
    const q = searchParams.get("q") ?? "";
    const isSuggest = searchParams.get("suggest") === "1";

    const where: Record<string, unknown> = {};

    if (year !== null) {
      if (month !== null) {
        where.tanggal = {
          gte: new Date(year, month, 1),
          lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
        };
      } else {
        where.tanggal = {
          gte: new Date(year, 0, 1),
          lte: new Date(year, 11, 31, 23, 59, 59, 999),
        };
      }
    }

    if (dariAkun) where.dariAkun = dariAkun;
    if (keAkun) where.keAkun = keAkun;

    if (q) {
      where.OR = [
        { dariAkun: { contains: q } },
        { keAkun: { contains: q } },
        { catatan: { contains: q } },
      ];
    }

    if (isSuggest && q) {
      const suggestions = await prisma.pindahAkun.findMany({
        where,
        select: { catatan: true, dariAkun: true, keAkun: true },
        take: 8,
      });
      const names = new Set<string>();
      suggestions.forEach((s) => {
        if (s.catatan && s.catatan.toLowerCase().includes(q.toLowerCase())) names.add(s.catatan);
        if (s.dariAkun.toLowerCase().includes(q.toLowerCase())) names.add(s.dariAkun);
        if (s.keAkun.toLowerCase().includes(q.toLowerCase())) names.add(s.keAkun);
      });
      return NextResponse.json({ suggestions: Array.from(names).slice(0, 8) });
    }

    const [rows, total, agg, allDari, allKe] = await Promise.all([
      prisma.pindahAkun.findMany({
        where,
        orderBy: { tanggal: "desc" },
        skip,
        take: limit,
      }),
      prisma.pindahAkun.count({ where }),
      prisma.pindahAkun.aggregate({
        where,
        _sum: { nominal: true },
      }),
      prisma.pindahAkun.findMany({
        select: { dariAkun: true },
        distinct: ["dariAkun"],
        orderBy: { dariAkun: "asc" },
      }),
      prisma.pindahAkun.findMany({
        select: { keAkun: true },
        distinct: ["keAkun"],
        orderBy: { keAkun: "asc" },
      }),
    ]);

    const totalNominal = Number(agg._sum.nominal ?? 0);

    return NextResponse.json({
      data: rows.map((r) => ({
        id: r.id,
        tanggal: r.tanggal.toISOString(),
        dariAkun: r.dariAkun,
        mataUangAsal: r.mataUangAsal,
        keAkun: r.keAkun,
        mataUangTujuan: r.mataUangTujuan,
        nominal: Number(r.nominal),
        catatan: r.catatan,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        totalNominal,
      },
      options: {
        dariAkun: allDari.map((a) => a.dariAkun),
        keAkun: allKe.map((a) => a.keAkun),
      },
    });
  } catch (error) {
    console.error("Error fetching pindah akun:", error);
    return NextResponse.json(
      { error: "Gagal memuat data pindah akun: " + (error instanceof Error ? error.message : "Internal error") },
      { status: 500 }
    );
  }
}

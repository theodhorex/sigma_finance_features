import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { LiabilitasStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.max(1, parseInt(searchParams.get("limit") ?? "25", 10));
    const skip = (page - 1) * limit;

    const mode = (searchParams.get("mode") || "OUTSTANDING").toUpperCase();
    const yearParam = searchParams.get("year");
    const monthParam = searchParams.get("month");
    const year = yearParam !== null && yearParam !== "" ? parseInt(yearParam, 10) : null;
    const month =
      monthParam !== null && monthParam !== "" && monthParam !== "ALL"
        ? parseInt(monthParam, 10)
        : null;

    const kategori = searchParams.get("kategori") || null;
    const statusParam = searchParams.get("status") || null;
    const q = searchParams.get("q") ?? "";
    const isSuggest = searchParams.get("suggest") === "1";

    const where: Record<string, unknown> = {};

    if (mode === "ORIGINATION") {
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
    } else {
      // OUTSTANDING mode (default) - Semua hutang aktif per akhir periode
      where.sisa = { gt: 0 };
      if (year !== null) {
        const targetDate =
          month !== null
            ? new Date(year, month + 1, 0, 23, 59, 59, 999)
            : new Date(year, 11, 31, 23, 59, 59, 999);
        where.tanggal = { lte: targetDate };
      }
    }

    if (kategori) where.kategori = kategori;
    if (statusParam && Object.values(LiabilitasStatus).includes(statusParam as LiabilitasStatus)) {
      where.status = statusParam as LiabilitasStatus;
      if (statusParam === LiabilitasStatus.LUNAS && mode === "OUTSTANDING") {
        delete where.sisa;
      }
    }

    if (q) {
      where.OR = [
        { nama: { contains: q } },
        { pihakPemberi: { contains: q } },
        { catatan: { contains: q } },
        { kategori: { contains: q } },
      ];
    }

    if (isSuggest && q) {
      const suggestions = await prisma.liabilitas.findMany({
        where,
        select: { nama: true, pihakPemberi: true, catatan: true },
        take: 8,
      });
      const names = new Set<string>();
      suggestions.forEach((s) => {
        if (s.nama.toLowerCase().includes(q.toLowerCase())) names.add(s.nama);
        if (s.pihakPemberi && s.pihakPemberi.toLowerCase().includes(q.toLowerCase())) names.add(s.pihakPemberi);
        if (s.catatan && s.catatan.toLowerCase().includes(q.toLowerCase())) names.add(s.catatan);
      });
      return NextResponse.json({ suggestions: Array.from(names).slice(0, 8) });
    }

    const [rows, total, agg, allKategori] = await Promise.all([
      prisma.liabilitas.findMany({
        where,
        orderBy: [{ jatuhTempo: "asc" }, { tanggal: "desc" }],
        skip,
        take: limit,
      }),
      prisma.liabilitas.count({ where }),
      prisma.liabilitas.aggregate({
        where,
        _sum: { nominal: true, terbayar: true, sisa: true },
      }),
      prisma.liabilitas.findMany({
        select: { kategori: true },
        distinct: ["kategori"],
        orderBy: { kategori: "asc" },
      }),
    ]);

    const totalNominal = Number(agg._sum.nominal ?? 0);
    const totalTerbayar = Number(agg._sum.terbayar ?? 0);
    const totalSisa = Number(agg._sum.sisa ?? 0);

    return NextResponse.json({
      data: rows.map((r) => ({
        id: r.id,
        tanggal: r.tanggal.toISOString(),
        nama: r.nama,
        kategori: r.kategori,
        pihakPemberi: r.pihakPemberi,
        jatuhTempo: r.jatuhTempo ? r.jatuhTempo.toISOString() : null,
        nominal: Number(r.nominal),
        terbayar: Number(r.terbayar),
        sisa: Number(r.sisa),
        mataUang: r.mataUang,
        status: r.status,
        catatan: r.catatan,
      })),
      meta: {
        mode,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        totalNominal,
        totalTerbayar,
        totalSisa,
      },
      options: {
        kategori: allKategori.map((k) => k.kategori),
        status: Object.values(LiabilitasStatus),
      },
    });
  } catch (error) {
    console.error("Error fetching liabilitas:", error);
    return NextResponse.json(
      { error: "Gagal memuat data liabilitas: " + (error instanceof Error ? error.message : "Internal error") },
      { status: 500 }
    );
  }
}

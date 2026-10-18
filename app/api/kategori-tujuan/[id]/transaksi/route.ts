import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateSaldoByNormal, calculateSaldoKategori } from "@/lib/categorize";

/**
 * GET /api/kategori-tujuan/[id]/transaksi?year=&month=&limit=&offset=
 *
 * Catatan penting konvensi waktu:
 * Parameter `month` bertipe 0-indexed (0 = Januari, 1 = Februari, ..., 11 = Desember)
 * sesuai konvensi JavaScript Date API yang digunakan di seluruh aplikasi.
 * Jika `year` dan `month` tidak disertakan, mengembalikan rincian transaksi kumulatif seluruh waktu.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const kategori = await prisma.kategoriTujuan.findUnique({
    where: { id },
  });

  if (!kategori) {
    return NextResponse.json(
      { error: "Kategori Tujuan tidak ditemukan." },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(req.url);
  const yearParam = searchParams.get("year");
  const monthParam = searchParams.get("month");
  const limitParam = searchParams.get("limit");
  const offsetParam = searchParams.get("offset");

  const hasYear = yearParam !== null && yearParam.trim() !== "";
  const hasMonth = monthParam !== null && monthParam.trim() !== "";

  let dateFilter: { gte: Date; lte: Date } | undefined;
  let parsedYear: number | null = null;
  let parsedMonth: number | null = null;

  if (hasYear) {
    parsedYear = parseInt(yearParam!, 10);
    if (isNaN(parsedYear)) {
      return NextResponse.json(
        { error: "Parameter year harus berupa angka tahun yang valid." },
        { status: 400 }
      );
    }
  }

  if (hasMonth) {
    // Parameter month adalah 0-indexed: 0 = Januari, ..., 11 = Desember
    parsedMonth = parseInt(monthParam!, 10);
    if (isNaN(parsedMonth) || parsedMonth < 0 || parsedMonth > 11) {
      return NextResponse.json(
        { error: "Parameter month harus antara 0 (Januari) dan 11 (Desember)." },
        { status: 400 }
      );
    }
  }

  if (parsedYear !== null && parsedMonth !== null) {
    // Filter 1 bulan spesifik (month 0-indexed)
    dateFilter = {
      gte: new Date(parsedYear, parsedMonth, 1, 0, 0, 0, 0),
      lte: new Date(parsedYear, parsedMonth + 1, 0, 23, 59, 59, 999),
    };
  } else if (parsedYear !== null && parsedMonth === null) {
    // Filter 1 tahun penuh jika hanya year yang diberikan
    dateFilter = {
      gte: new Date(parsedYear, 0, 1, 0, 0, 0, 0),
      lte: new Date(parsedYear, 11, 31, 23, 59, 59, 999),
    };
  } else if (parsedYear === null && parsedMonth !== null) {
    const currentYear = new Date().getFullYear();
    parsedYear = currentYear;
    dateFilter = {
      gte: new Date(currentYear, parsedMonth, 1, 0, 0, 0, 0),
      lte: new Date(currentYear, parsedMonth + 1, 0, 23, 59, 59, 999),
    };
  }

  const limit =
    limitParam !== null && limitParam.trim() !== ""
      ? Math.min(500, Math.max(1, parseInt(limitParam, 10) || 50))
      : 50;
  const offset =
    offsetParam !== null && offsetParam.trim() !== ""
      ? Math.max(0, parseInt(offsetParam, 10) || 0)
      : 0;

  const whereClause = {
    kategoriNeraca: kategori.kategoriNeraca,
    kategoriTujuan: kategori.nama,
    ...(dateFilter ? { tanggal: dateFilter } : {}),
  };

  const [rows, totalCount, aggByPosisi] = await Promise.all([
    prisma.jurnalNeraca.findMany({
      where: whereClause,
      orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
      take: limit,
      skip: offset,
    }),
    prisma.jurnalNeraca.count({ where: whereClause }),
    prisma.jurnalNeraca.groupBy({
      by: ["posisi"],
      _sum: { nominal: true },
      where: whereClause,
    }),
  ]);

  let totalDebit = 0;
  let totalKredit = 0;
  for (const g of aggByPosisi) {
    const val = Number(g._sum.nominal ?? 0);
    if (g.posisi === "DEBIT") totalDebit += val;
    if (g.posisi === "KREDIT") totalKredit += val;
  }

  const saldo = calculateSaldoByNormal(kategori.saldoNormal, totalDebit, totalKredit);
  const saldoNeraca = calculateSaldoKategori(
    kategori.kategoriNeraca,
    totalDebit,
    totalKredit,
    kategori.saldoNormal
  );

  const transaksi = rows.map((r) => ({
    id: r.id,
    tanggal: r.tanggal,
    deskripsi: r.deskripsi,
    nominal: Number(r.nominal),
    posisi: r.posisi,
    sumber: r.sumber,
    jenisEfek: r.jenisEfek,
  }));

  return NextResponse.json({
    kategori: {
      id: kategori.id,
      nama: kategori.nama,
      kategoriNeraca: kategori.kategoriNeraca,
      saldoNormal: kategori.saldoNormal,
      isSistem: kategori.isSistem,
      aktif: kategori.isActive,
    },
    period: {
      year: parsedYear,
      month: parsedMonth,
      isCumulative: !dateFilter,
    },
    pagination: {
      limit,
      offset,
      total: totalCount,
    },
    ringkasan: {
      totalDebit,
      totalKredit,
      saldoNormal: kategori.saldoNormal,
      saldo,
      saldoNeraca,
    },
    transaksi,
  });
}

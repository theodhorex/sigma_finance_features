import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isoDate } from "./dates";
import { getUsdIdrRate, toIdr } from "./kurs";
import type {
  PengeluaranListResult,
  PengeluaranOptions,
  PengeluaranQueryParams,
  PengeluaranRow,
  SuggestPengeluaranParams,
} from "@/lib/types/pengeluaran";

/** Validasi dan normalisasi parameter paginasi (page >= 1, limit 1..100). */
export function clampPagination(page?: number, limit?: number): { page: number; limit: number; skip: number } {
  const validPage = Number.isFinite(page) && (page as number) >= 1 ? Math.floor(page as number) : 1;
  const validLimit = Number.isFinite(limit)
    ? Math.min(100, Math.max(1, Math.floor(limit as number)))
    : 25;
  const skip = (validPage - 1) * validLimit;
  return { page: validPage, limit: validLimit, skip };
}

/** Validasi dan normalisasi filter bulan (1-12) dan tahun (2000-2100). */
export function clampMonthYear(
  month?: number,
  year?: number,
  now: Date = new Date()
): { month: number; year: number } {
  const defaultMonth = now.getUTCMonth() + 1;
  const defaultYear = now.getUTCFullYear();

  const validMonth = Number.isFinite(month)
    ? Math.min(12, Math.max(1, Math.floor(month as number)))
    : defaultMonth;

  const validYear = Number.isFinite(year)
    ? Math.min(2100, Math.max(2000, Math.floor(year as number)))
    : defaultYear;

  return { month: validMonth, year: validYear };
}

/** Hitung konversi nominal pengeluaran ke IDR. */
export function calculateRowAmounts(
  row: { nominal: unknown; mataUang: string },
  usdRate: number
): {
  nominal: number;
  nominalIdr: number;
} {
  const nominal = Number(row.nominal || 0);
  const nominalIdr = Math.round(toIdr(nominal, row.mataUang, usdRate));

  return {
    nominal,
    nominalIdr,
  };
}

/** Agregasi total nominal pengeluaran dalam IDR per grup mata uang. */
export function aggregateTotals(
  groups: Array<{ mataUang: string; _sum: { nominal: number | null } }>,
  usdRate: number
): {
  totalNominal: number;
} {
  let totalNominal = 0;

  for (const g of groups) {
    const nom = Number(g._sum.nominal || 0);
    totalNominal += toIdr(nom, g.mataUang, usdRate);
  }

  return {
    totalNominal: Math.round(totalNominal),
  };
}

/** Mengambil data pengeluaran berhalaman, ringkasan IDR, dan opsi filter. */
export async function getPengeluaranList({
  month,
  year,
  page,
  limit,
  q,
  kategori,
  sumberAkun,
  mataUang,
}: PengeluaranQueryParams): Promise<PengeluaranListResult> {
  const { month: m, year: y } = clampMonthYear(month, year);
  const { page: p, limit: l, skip } = clampPagination(page, limit);

  const startDate = new Date(Date.UTC(y, m - 1, 1));
  const endDate = new Date(Date.UTC(y, m, 1));
  const monthRange = { gte: startDate, lt: endDate };

  const where: Prisma.PengeluaranWhereInput = {
    tanggal: monthRange,
  };

  if (kategori?.trim()) {
    where.kategori = kategori.trim();
  }
  if (sumberAkun?.trim()) {
    where.sumberAkun = sumberAkun.trim();
  }
  if (mataUang?.trim()) {
    where.mataUang = mataUang.trim();
  }
  if (q?.trim()) {
    where.nama = { contains: q.trim() };
  }

  const usdRate = await getUsdIdrRate();

  const [rows, total, agg, allKategori, allSumberAkun, allMataUang] = await Promise.all([
    prisma.pengeluaran.findMany({
      where,
      orderBy: [{ tanggal: "asc" }, { id: "asc" }],
      skip,
      take: l,
    }),
    prisma.pengeluaran.count({ where }),
    prisma.pengeluaran.groupBy({
      by: ["mataUang"],
      _sum: { nominal: true },
      where,
    }),
    prisma.pengeluaran.findMany({
      where: { tanggal: monthRange },
      select: { kategori: true },
      distinct: ["kategori"],
      orderBy: { kategori: "asc" },
    }),
    prisma.pengeluaran.findMany({
      where: { tanggal: monthRange },
      select: { sumberAkun: true },
      distinct: ["sumberAkun"],
      orderBy: { sumberAkun: "asc" },
    }),
    prisma.pengeluaran.findMany({
      where: { tanggal: monthRange },
      select: { mataUang: true },
      distinct: ["mataUang"],
      orderBy: { mataUang: "asc" },
    }),
  ]);

  const convertedRows: PengeluaranRow[] = rows.map((r) => {
    const amounts = calculateRowAmounts({ nominal: r.nominal, mataUang: r.mataUang }, usdRate);
    return {
      id: r.id,
      tanggal: isoDate(r.tanggal),
      nama: r.nama,
      noReferensi: r.noReferensi,
      kategori: r.kategori,
      sumberAkun: r.sumberAkun,
      mataUang: r.mataUang,
      project: r.project,
      nominal: amounts.nominal,
      nominalIdr: amounts.nominalIdr,
      catatan: r.catatan,
    };
  });

  const totals = aggregateTotals(
    agg.map((g) => ({
      mataUang: g.mataUang,
      _sum: {
        nominal: g._sum.nominal ? Number(g._sum.nominal) : null,
      },
    })),
    usdRate
  );

  const options: PengeluaranOptions = {
    kategori: allKategori.map((r) => r.kategori).filter(Boolean),
    sumberAkun: allSumberAkun.map((r) => r.sumberAkun).filter(Boolean),
    mataUang: allMataUang.map((r) => r.mataUang).filter(Boolean),
  };

  return {
    rows: convertedRows,
    meta: {
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l),
      totalNominal: totals.totalNominal,
    },
    options,
  };
}

/** Memberikan saran pencarian nama pengeluaran untuk autocomplete. */
export async function suggestNamaPengeluaran({
  month,
  year,
  q,
  kategori,
  sumberAkun,
  mataUang,
  limit = 8,
}: SuggestPengeluaranParams): Promise<string[]> {
  const query = q?.trim();
  if (!query) return [];

  const takeLimit = Math.min(Math.max(1, limit), 20);
  const where: Prisma.PengeluaranWhereInput = {
    nama: { contains: query },
  };

  if (month && year) {
    const { month: m, year: y } = clampMonthYear(month, year);
    const startDate = new Date(Date.UTC(y, m - 1, 1));
    const endDate = new Date(Date.UTC(y, m, 1));
    where.tanggal = { gte: startDate, lt: endDate };
  }

  if (kategori?.trim()) where.kategori = kategori.trim();
  if (sumberAkun?.trim()) where.sumberAkun = sumberAkun.trim();
  if (mataUang?.trim()) where.mataUang = mataUang.trim();

  const suggestions = await prisma.pengeluaran.findMany({
    where,
    select: { nama: true },
    distinct: ["nama"],
    orderBy: { nama: "asc" },
    take: takeLimit,
  });

  return suggestions.map((r) => r.nama);
}

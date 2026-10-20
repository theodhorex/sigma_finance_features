import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isoDate } from "./dates";
import { getUsdIdrRate, toIdr } from "./kurs";
import type {
  PemasukanListResult,
  PemasukanOptions,
  PemasukanQueryParams,
  PemasukanRow,
  SuggestKeteranganParams,
} from "@/lib/types/pemasukan";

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

/** Hitung sisa dan konversi mata uang untuk satu baris pemasukan. */
export function calculateRowAmounts(
  row: { total: unknown; diterima: unknown; mataUang: string },
  usdRate: number
): {
  total: number;
  diterima: number;
  sisa: number;
  totalIdr: number;
  diterimaIdr: number;
  sisaIdr: number;
} {
  const total = Number(row.total || 0);
  const diterima = Number(row.diterima || 0);
  const sisa = total - diterima;

  const totalIdr = Math.round(toIdr(total, row.mataUang, usdRate));
  const diterimaIdr = Math.round(toIdr(diterima, row.mataUang, usdRate));
  const sisaIdr = Math.round(toIdr(sisa, row.mataUang, usdRate));

  return {
    total,
    diterima,
    sisa,
    totalIdr,
    diterimaIdr,
    sisaIdr,
  };
}

/** Agregasi total ditagihkan, diterima, dan sisa dalam IDR per grup mata uang. */
export function aggregateTotals(
  groups: Array<{ mataUang: string; _sum: { total: number | null; diterima: number | null } }>,
  usdRate: number
): {
  totalInvoiced: number;
  totalDiterima: number;
  totalSisa: number;
} {
  let totalInvoiced = 0;
  let totalDiterima = 0;

  for (const g of groups) {
    const tot = Number(g._sum.total || 0);
    const dit = Number(g._sum.diterima || 0);
    totalInvoiced += toIdr(tot, g.mataUang, usdRate);
    totalDiterima += toIdr(dit, g.mataUang, usdRate);
  }

  const roundedInvoiced = Math.round(totalInvoiced);
  const roundedDiterima = Math.round(totalDiterima);
  const totalSisa = roundedInvoiced - roundedDiterima;

  return {
    totalInvoiced: roundedInvoiced,
    totalDiterima: roundedDiterima,
    totalSisa,
  };
}

/** Mengambil data pemasukan berhalaman, ringkasan IDR, dan opsi filter. */
export async function getPemasukanList({
  month,
  year,
  page,
  limit,
  q,
  liniBisnis,
  akunTujuan,
  mataUang,
}: PemasukanQueryParams): Promise<PemasukanListResult> {
  const { month: m, year: y } = clampMonthYear(month, year);
  const { page: p, limit: l, skip } = clampPagination(page, limit);

  const startDate = new Date(Date.UTC(y, m - 1, 1));
  const endDate = new Date(Date.UTC(y, m, 1));
  const monthRange = { gte: startDate, lt: endDate };

  const where: Prisma.PemasukanWhereInput = {
    tanggal: monthRange,
  };

  if (liniBisnis?.trim()) {
    where.liniBisnis = liniBisnis.trim();
  }
  if (akunTujuan?.trim()) {
    where.akunTujuan = akunTujuan.trim();
  }
  if (mataUang?.trim()) {
    where.mataUang = mataUang.trim();
  }
  if (q?.trim()) {
    where.keterangan = { contains: q.trim() };
  }

  const usdRate = await getUsdIdrRate();

  const [rows, total, agg, allLiniBisnis, allAkunTujuan, allMataUang] = await Promise.all([
    prisma.pemasukan.findMany({
      where,
      orderBy: [{ tanggal: "asc" }, { id: "asc" }],
      skip,
      take: l,
    }),
    prisma.pemasukan.count({ where }),
    prisma.pemasukan.groupBy({
      by: ["mataUang"],
      _sum: { total: true, diterima: true },
      where,
    }),
    prisma.pemasukan.findMany({
      where: { tanggal: monthRange },
      select: { liniBisnis: true },
      distinct: ["liniBisnis"],
      orderBy: { liniBisnis: "asc" },
    }),
    prisma.pemasukan.findMany({
      where: { tanggal: monthRange },
      select: { akunTujuan: true },
      distinct: ["akunTujuan"],
      orderBy: { akunTujuan: "asc" },
    }),
    prisma.pemasukan.findMany({
      where: { tanggal: monthRange },
      select: { mataUang: true },
      distinct: ["mataUang"],
      orderBy: { mataUang: "asc" },
    }),
  ]);

  const convertedRows: PemasukanRow[] = rows.map((r) => {
    const amounts = calculateRowAmounts(
      { total: r.total, diterima: r.diterima, mataUang: r.mataUang },
      usdRate
    );
    return {
      id: r.id,
      tanggal: isoDate(r.tanggal),
      keterangan: r.keterangan,
      noReferensi: r.noReferensi,
      liniBisnis: r.liniBisnis,
      akunTujuan: r.akunTujuan,
      mataUang: r.mataUang,
      project: r.project,
      total: amounts.total,
      diterima: amounts.diterima,
      sisa: amounts.sisa,
      status: r.status,
      jumlahPembayaran: r.jumlahPembayaran,
      catatan: r.catatan,
      totalIdr: amounts.totalIdr,
      diterimaIdr: amounts.diterimaIdr,
      sisaIdr: amounts.sisaIdr,
    };
  });

  const totals = aggregateTotals(
    agg.map((g) => ({
      mataUang: g.mataUang,
      _sum: {
        total: g._sum.total ? Number(g._sum.total) : null,
        diterima: g._sum.diterima ? Number(g._sum.diterima) : null,
      },
    })),
    usdRate
  );

  const options: PemasukanOptions = {
    liniBisnis: allLiniBisnis.map((r) => r.liniBisnis).filter(Boolean),
    akunTujuan: allAkunTujuan.map((r) => r.akunTujuan).filter(Boolean),
    mataUang: allMataUang.map((r) => r.mataUang).filter(Boolean),
  };

  return {
    rows: convertedRows,
    meta: {
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l),
      totalInvoiced: totals.totalInvoiced,
      totalDiterima: totals.totalDiterima,
      totalSisa: totals.totalSisa,
    },
    options,
  };
}

/** Memberikan saran pencarian keterangan transaksi pemasukan. */
export async function suggestKeterangan({
  month,
  year,
  q,
  liniBisnis,
  akunTujuan,
  mataUang,
  limit = 8,
}: SuggestKeteranganParams): Promise<string[]> {
  const query = q?.trim();
  if (!query) return [];

  const takeLimit = Math.min(Math.max(1, limit), 20);
  const where: Prisma.PemasukanWhereInput = {
    keterangan: { contains: query },
  };

  if (month && year) {
    const { month: m, year: y } = clampMonthYear(month, year);
    const startDate = new Date(Date.UTC(y, m - 1, 1));
    const endDate = new Date(Date.UTC(y, m, 1));
    where.tanggal = { gte: startDate, lt: endDate };
  }

  if (liniBisnis?.trim()) where.liniBisnis = liniBisnis.trim();
  if (akunTujuan?.trim()) where.akunTujuan = akunTujuan.trim();
  if (mataUang?.trim()) where.mataUang = mataUang.trim();

  const suggestions = await prisma.pemasukan.findMany({
    where,
    select: { keterangan: true },
    distinct: ["keterangan"],
    orderBy: { keterangan: "asc" },
    take: takeLimit,
  });

  return suggestions.map((r) => r.keterangan);
}

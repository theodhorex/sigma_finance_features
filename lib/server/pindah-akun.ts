import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isoDate } from "./dates";
import { getUsdIdrRate, toIdr } from "./kurs";
import { toCsv, type Sel } from "./csv";
import type {
  PindahAkunListResult,
  PindahAkunOptions,
  PindahAkunQueryParams,
  PindahAkunRow,
  SuggestPindahAkunParams,
} from "@/lib/types/pindah-akun";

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

/** Hitung konversi nominal transfer ke IDR. */
export function calculateRowAmounts(
  row: {
    nominal: unknown;
    mataUangAsal: string;
    nominalTujuan?: unknown;
    mataUangTujuan?: string;
  },
  usdRate: number
): {
  nominal: number;
  nominalIdr: number;
  nominalTujuan: number | null;
  nominalTujuanIdr: number | null;
} {
  const nominal = Number(row.nominal || 0);
  const nominalIdr = Math.round(toIdr(nominal, row.mataUangAsal, usdRate));

  let nominalTujuan: number | null = null;
  let nominalTujuanIdr: number | null = null;

  if (row.nominalTujuan !== null && row.nominalTujuan !== undefined) {
    nominalTujuan = Number(row.nominalTujuan);
    nominalTujuanIdr = Math.round(toIdr(nominalTujuan, row.mataUangTujuan || "IDR", usdRate));
  }

  return {
    nominal,
    nominalIdr,
    nominalTujuan,
    nominalTujuanIdr,
  };
}

/** Agregasi total nominal transfer dalam IDR per grup mata uang asal. */
export function aggregateTotals(
  groups: Array<{ mataUangAsal: string; _sum: { nominal: number | null } }>,
  usdRate: number
): {
  totalNominal: number;
} {
  let totalNominal = 0;

  for (const g of groups) {
    const nom = Number(g._sum.nominal || 0);
    totalNominal += toIdr(nom, g.mataUangAsal, usdRate);
  }

  return {
    totalNominal: Math.round(totalNominal),
  };
}

/** Mengambil data pindah akun berhalaman, ringkasan IDR, dan opsi filter. */
export async function getPindahAkunList({
  month,
  year,
  page,
  limit,
  q,
  dariAkun,
  keAkun,
}: PindahAkunQueryParams): Promise<PindahAkunListResult> {
  const { month: m, year: y } = clampMonthYear(month, year);
  const { page: p, limit: l, skip } = clampPagination(page, limit);

  const startDate = new Date(Date.UTC(y, m - 1, 1));
  const endDate = new Date(Date.UTC(y, m, 1));
  const monthRange = { gte: startDate, lt: endDate };

  const where: Prisma.PindahAkunWhereInput = {
    tanggal: monthRange,
  };

  if (dariAkun?.trim()) {
    where.dariAkun = dariAkun.trim();
  }
  if (keAkun?.trim()) {
    where.keAkun = keAkun.trim();
  }
  if (q?.trim()) {
    const query = q.trim();
    where.OR = [
      { dariAkun: { contains: query } },
      { keAkun: { contains: query } },
      { catatan: { contains: query } },
    ];
  }

  const usdRate = await getUsdIdrRate();

  const [rows, total, agg, allDari, allKe] = await Promise.all([
    prisma.pindahAkun.findMany({
      where,
      orderBy: [{ tanggal: "desc" }, { id: "asc" }],
      skip,
      take: l,
    }),
    prisma.pindahAkun.count({ where }),
    prisma.pindahAkun.groupBy({
      by: ["mataUangAsal"],
      _sum: { nominal: true },
      where,
    }),
    prisma.pindahAkun.findMany({
      where: { tanggal: monthRange },
      select: { dariAkun: true },
      distinct: ["dariAkun"],
      orderBy: { dariAkun: "asc" },
    }),
    prisma.pindahAkun.findMany({
      where: { tanggal: monthRange },
      select: { keAkun: true },
      distinct: ["keAkun"],
      orderBy: { keAkun: "asc" },
    }),
  ]);

  const convertedRows: PindahAkunRow[] = rows.map((r) => {
    const amounts = calculateRowAmounts(
      {
        nominal: r.nominal,
        mataUangAsal: r.mataUangAsal,
        nominalTujuan: r.nominalTujuan,
        mataUangTujuan: r.mataUangTujuan,
      },
      usdRate
    );
    return {
      id: r.id,
      tanggal: isoDate(r.tanggal),
      dariAkun: r.dariAkun,
      mataUangAsal: r.mataUangAsal,
      keAkun: r.keAkun,
      mataUangTujuan: r.mataUangTujuan,
      nominal: amounts.nominal,
      nominalIdr: amounts.nominalIdr,
      nominalTujuan: amounts.nominalTujuan,
      nominalTujuanIdr: amounts.nominalTujuanIdr,
      catatan: r.catatan,
    };
  });

  const totals = aggregateTotals(
    agg.map((g) => ({
      mataUangAsal: g.mataUangAsal,
      _sum: {
        nominal: g._sum.nominal ? Number(g._sum.nominal) : null,
      },
    })),
    usdRate
  );

  const options: PindahAkunOptions = {
    dariAkun: allDari.map((r) => r.dariAkun).filter(Boolean),
    keAkun: allKe.map((r) => r.keAkun).filter(Boolean),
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

/** Memberikan saran pencarian transaksi pindah akun. */
export async function suggestPindahAkun({
  month,
  year,
  q,
  dariAkun,
  keAkun,
  limit = 8,
}: SuggestPindahAkunParams): Promise<string[]> {
  const query = q?.trim();
  if (!query) return [];

  const takeLimit = Math.min(Math.max(1, limit), 20);
  const where: Prisma.PindahAkunWhereInput = {};

  if (month && year) {
    const { month: m, year: y } = clampMonthYear(month, year);
    const startDate = new Date(Date.UTC(y, m - 1, 1));
    const endDate = new Date(Date.UTC(y, m, 1));
    where.tanggal = { gte: startDate, lt: endDate };
  }

  if (dariAkun?.trim()) where.dariAkun = dariAkun.trim();
  if (keAkun?.trim()) where.keAkun = keAkun.trim();

  where.OR = [
    { dariAkun: { contains: query } },
    { keAkun: { contains: query } },
    { catatan: { contains: query } },
  ];

  const suggestions = await prisma.pindahAkun.findMany({
    where,
    select: { catatan: true, dariAkun: true, keAkun: true },
    take: takeLimit * 2,
  });

  const results = new Set<string>();
  const lowerQ = query.toLowerCase();

  for (const s of suggestions) {
    if (s.catatan && s.catatan.toLowerCase().includes(lowerQ)) results.add(s.catatan);
    if (s.dariAkun.toLowerCase().includes(lowerQ)) results.add(s.dariAkun);
    if (s.keAkun.toLowerCase().includes(lowerQ)) results.add(s.keAkun);
    if (results.size >= takeLimit) break;
  }

  return Array.from(results).slice(0, takeLimit);
}

/** Ekspor daftar pindah akun ke CSV. */
export async function eksporPindahAkunCsv(params: {
  month?: number;
  year?: number;
  dariAkun?: string;
  keAkun?: string;
}): Promise<{ filename: string; body: string }> {
  const { month: m, year: y } = clampMonthYear(params.month, params.year);
  const startDate = new Date(Date.UTC(y, m - 1, 1));
  const endDate = new Date(Date.UTC(y, m, 1));

  const where: Prisma.PindahAkunWhereInput = {
    tanggal: { gte: startDate, lt: endDate },
  };

  if (params.dariAkun?.trim()) where.dariAkun = params.dariAkun.trim();
  if (params.keAkun?.trim()) where.keAkun = params.keAkun.trim();

  const rows = await prisma.pindahAkun.findMany({
    where,
    orderBy: [{ tanggal: "desc" }, { id: "asc" }],
  });

  const csvRows: Sel[][] = [
    ["No", "Tanggal", "Dari Akun", "Mata Uang Asal", "Ke Akun", "Mata Uang Tujuan", "Nominal", "Catatan"],
    ...rows.map((r, idx): Sel[] => [
      idx + 1,
      isoDate(r.tanggal),
      r.dariAkun,
      r.mataUangAsal,
      r.keAkun,
      r.mataUangTujuan,
      Number(r.nominal),
      r.catatan || "",
    ]),
  ];

  const monthStr = String(m).padStart(2, "0");
  const filename = `Mutasi_Pindah_Akun_${y}_${monthStr}.csv`;

  return {
    filename,
    body: toCsv(csvRows),
  };
}

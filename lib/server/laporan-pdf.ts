import "server-only";
import { MONTH_NAMES } from "@/lib/format";
import type { LaporanPdfData } from "@/lib/types/laporan-pdf";
import { hitungLabaRugi, hitungNeraca } from "@/lib/server/laporan";
import { intParam } from "@/lib/server/params";

export interface LaporanPdfParamsInput {
  month?: string | null;
  year?: string | null;
}

export interface ParsedLaporanPdfParams {
  month: number;
  year: number;
}

/** Format label bulan dan tahun periode laporan, misal "Oktober 2026". */
export function formatPeriodeLabel(year: number, month: number): string {
  if (month < 1 || month > 12) {
    throw new Error(`Bulan tidak valid: ${month}`);
  }
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** Validasi dan parsing parameter month (1-12) & year (2000-2100); default waktu sekarang. */
export function parseLaporanPdfParams(
  params: LaporanPdfParamsInput,
  now = new Date()
): ParsedLaporanPdfParams {
  const month = intParam(params.month ?? null, "month", 1, 12, now.getMonth() + 1);
  const year = intParam(params.year ?? null, "year", 2000, 2100, now.getFullYear());
  return { month, year };
}

/** Mengambil data neraca & laba rugi konsolidasi terformat untuk Laporan PDF. */
export async function buildLaporanPdf(year: number, month: number): Promise<LaporanPdfData> {
  const [neraca, labaRugi] = await Promise.all([
    hitungNeraca(year, month),
    hitungLabaRugi(year, month, "all"),
  ]);

  const isBalanced = Math.abs(neraca.totalAssets - neraca.liabilitiesPlusEquity) < 1;

  return {
    generatedAt: new Date().toISOString(),
    period: {
      year,
      month,
      label: formatPeriodeLabel(year, month),
    },
    neraca: {
      assets: neraca.assets,
      totalAssets: neraca.totalAssets,
      liabilities: neraca.liabilities,
      totalLiabilities: neraca.totalLiabilities,
      equity: neraca.equity,
      totalEquity: neraca.totalEquity,
      liabilitiesPlusEquity: neraca.liabilitiesPlusEquity,
      isBalanced,
    },
    labaRugi: {
      revenue: labaRugi.revenue,
      totalRevenue: labaRugi.totalRevenue,
      expense: labaRugi.expense,
      totalExpense: labaRugi.totalExpense,
      net: labaRugi.net,
    },
  };
}

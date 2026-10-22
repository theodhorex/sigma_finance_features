import type { ReportLine } from "@/lib/types/dashboard";

/** Kontrak GET /api/reports/pdf?mode=bulan|tahun&month=1-12&year=YYYY (JSON; PDF dibuat di klien lewat jendela cetak browser). */
export interface LaporanPdfData {
  generatedAt: string; // ISO
  period: { year: number; month: number | null; label: string }; // month 1-12, atau null = satu tahun penuh; label mis. "Oktober 2026" / "Tahun 2026 (Januari - Desember)"
  neraca: {
    assets: ReportLine[];
    totalAssets: number;
    liabilities: ReportLine[];
    totalLiabilities: number;
    equity: ReportLine[]; // sudah berurutan: Modal Pemilik, Laba Ditahan, Laba (Rugi) Berjalan, dst.
    totalEquity: number;
    liabilitiesPlusEquity: number;
    isBalanced: boolean;
  };
  labaRugi: {
    revenue: ReportLine[];
    totalRevenue: number;
    expense: ReportLine[];
    totalExpense: number;
    net: number;
  };
}

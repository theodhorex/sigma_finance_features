import type { ReportLine } from "@/lib/types/dashboard";

/** Kontrak GET /api/reports/pdf?mode=bulan|tahun&month=1-12&year=YYYY (JSON; PDF dibuat di klien lewat jendela cetak browser). */
export interface LaporanPdfNeraca {
  assets: ReportLine[];
  totalAssets: number;
  liabilities: ReportLine[];
  totalLiabilities: number;
  equity: ReportLine[]; // sudah berurutan: Modal Pemilik, Laba Ditahan, Laba (Rugi) Berjalan, dst.
  totalEquity: number;
  liabilitiesPlusEquity: number;
  isBalanced: boolean;
}

export interface LaporanPdfLabaRugi {
  revenue: ReportLine[];
  totalRevenue: number;
  expense: ReportLine[];
  totalExpense: number;
  net: number;
}

/** Rincian satu bulan di dalam laporan tahunan. */
export interface LaporanPdfBulan {
  month: number; // 1-12
  label: string; // mis. "Januari 2026"
  neraca: LaporanPdfNeraca;
  labaRugi: LaporanPdfLabaRugi;
}

export interface LaporanPdfData {
  generatedAt: string; // ISO
  period: { year: number; month: number | null; label: string }; // month 1-12, atau null = satu tahun penuh; label mis. "Oktober 2026" / "Tahun 2026 (Januari - Desember)"
  neraca: LaporanPdfNeraca; // pada mode tahun: neraca per akhir tahun
  labaRugi: LaporanPdfLabaRugi; // pada mode tahun: laba rugi setahun penuh
  /** Hanya pada mode tahun: rincian per bulan (Januari sampai bulan terakhir yang sudah berjalan), berurutan. */
  bulanan?: LaporanPdfBulan[];
}

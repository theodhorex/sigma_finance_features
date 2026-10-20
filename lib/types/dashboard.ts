// KONTRAK BERSAMA frontend <-> backend. Dimiliki Project Manager.
// Jangan diubah oleh subagent; kalau perlu perubahan, laporkan ke PM.
// Semua nilai uang = integer Rupiah (tanpa desimal). Format "Rp 428.002.037" dilakukan di frontend.

export type Entity = "all" | "robotics" | "store" | "project";

/** GET /api/dashboard?month=10&year=2026&entity=all */
export interface DashboardResponse {
  period: { month: number; year: number; label: string }; // label: "Oktober 2026"
  generatedAt: string; // ISO datetime
  summary: {
    income: { total: number; transactionCount: number };
    expense: { total: number; transactionCount: number };
    net: { total: number; status: "surplus" | "defisit" };
    assetBookValue: { total: number; assetCount: number };
  };
  topExpenseCategories: TopExpenseCategory[]; // maks 5, urut desc
  recentUploads: RecentUpload[]; // maks 8, urut terbaru
  profitLoss: { revenue: ReportLine[]; totalRevenue: number; /* + sections lain bila perlu */ };
  balanceSheet: {
    assets: ReportLine[];
    totalAssets: number;
    liabilities: ReportLine[];
    totalLiabilities: number;
    equity: ReportLine[];
    totalEquity: number;
    liabilitiesPlusEquity: number;
  };
}

export interface TopExpenseCategory {
  rank: number;
  name: string;
  count: number; // jumlah transaksi
  amount: number;
  percentOfTop: number; // 0-100, relatif ke kategori terbesar (untuk lebar progress bar)
}

export interface RecentUpload {
  id: string;
  fileName: string;
  rows: Partial<Record<"income" | "expense" | "asset" | "transfer" | "liability", number>>; // jumlah baris per tipe
  status: "PROCESSED" | "FAILED";
  uploadedAt: string; // ISO datetime
}

export interface ReportLine {
  label: string;
  count?: number; // "11x"
  amount: number;
}

/** GET /api/dashboard/chart?mode=monthly|yearly&year=2026&month=10&entity=all */
export interface ChartResponse {
  mode: "monthly" | "yearly";
  totals: { income: number; expense: number; net: number };
  points: { label: string; income: number; expense: number }[]; // monthly: per hari; yearly: per bulan
}

/** GET /api/navigation -> isi sidebar bagian "Neraca & Kategori Tujuan" */
export interface NavigationResponse {
  groups: { key: "aset" | "liabilitas" | "ekuitas"; label: string; items: { label: string; href: string }[] }[];
}

/** GET /api/reports/export?type=laba-rugi|neraca&format=csv&month&year&entity  -> file CSV */
/** GET /api/reports/pdf?month&year  -> application/pdf */

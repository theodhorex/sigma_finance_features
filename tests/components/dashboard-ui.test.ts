import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SummaryCards from "@/app/components/SummaryCards";
import RecentUploads from "@/app/components/RecentUploads";
import TopExpenseCategories from "@/app/components/TopExpenseCategories";
import ReportPanel from "@/app/components/ReportPanel";
import type { DashboardResponse } from "@/lib/types/dashboard";

const dummyData: DashboardResponse = {
  period: { month: 10, year: 2026, label: "Oktober 2026" },
  generatedAt: "2026-10-21T10:00:00.000Z",
  summary: {
    income: { total: 10000000, transactionCount: 5 },
    expense: { total: 4000000, transactionCount: 3 },
    net: { total: 6000000, status: "surplus" },
    assetBookValue: { total: 20000000, assetCount: 2 },
  },
  topExpenseCategories: [
    { rank: 1, name: "Gaji & Honor", count: 2, amount: 3000000, percentOfTop: 100 },
  ],
  recentUploads: [
    {
      id: "u1",
      fileName: "transaksi.csv",
      rows: { income: 5 },
      status: "PROCESSED",
      uploadedAt: "2026-10-21T09:00:00.000Z",
    },
  ],
  profitLoss: {
    revenue: [{ label: "Penjualan", count: 5, amount: 10000000 }],
    totalRevenue: 10000000,
  },
  balanceSheet: {
    assets: [{ label: "Kas", amount: 15000000 }],
    totalAssets: 15000000,
    liabilities: [{ label: "Hutang", amount: 5000000 }],
    totalLiabilities: 5000000,
    equity: [{ label: "Modal", amount: 10000000 }],
    totalEquity: 10000000,
    liabilitiesPlusEquity: 15000000,
  },
};

describe("SummaryCards component", () => {
  it("renders summary cards with SummaryCardGrid and without repeating period subtitle", () => {
    const markup = renderToStaticMarkup(createElement(SummaryCards, { data: dummyData }));
    expect(markup).toContain("Total Pemasukan");
    expect(markup).toContain("Total Pengeluaran");
    expect(markup).toContain("Bersih (Laba / Rugi)");
    expect(markup).toContain("Nilai Buku Aset");
    expect(markup).toContain("5 transaksi");
    expect(markup).toContain("Surplus");
    // Repeating subtitle period.label ("Oktober 2026") should NOT be present in SummaryCards
    expect(markup).not.toContain("Oktober 2026");
  });
});

describe("RecentUploads component", () => {
  it("renders with updated title, Berkas column, Unggah Baru button, and mapped status label", () => {
    const markup = renderToStaticMarkup(createElement(RecentUploads, { items: dummyData.recentUploads }));
    expect(markup).toContain("Riwayat Unggah Terakhir");
    expect(markup).toContain("Unggah Baru");
    expect(markup).toContain("Berkas");
    expect(markup).toContain("Berhasil diproses");
    expect(markup).not.toContain(">PROCESSED<");
  });

  it("makes each file name a button that opens the upload detail", () => {
    const markup = renderToStaticMarkup(createElement(RecentUploads, { items: dummyData.recentUploads }));
    expect(markup).toContain("Lihat isi unggahan transaksi.csv");
    expect(markup).not.toContain("Detail unggahan");
  });
});

describe("TopExpenseCategories component", () => {
  it("renders categories using Card and CardHeader without rounded-full", () => {
    const markup = renderToStaticMarkup(createElement(TopExpenseCategories, { items: dummyData.topExpenseCategories }));
    expect(markup).toContain("Top Kategori Pengeluaran");
    expect(markup).toContain("Gaji &amp; Honor");
    expect(markup).not.toContain("rounded-full");
  });
});

describe("ReportPanel component", () => {
  it("renders Dibuat pada, export buttons with titles, and Buat PDF button", () => {
    const markup = renderToStaticMarkup(
      createElement(ReportPanel, {
        data: dummyData,
        entity: "all",
        tabHref: (e: string) => `/?entity=${e}`,
      })
    );
    expect(markup).toContain("Dibuat pada:");
    expect(markup).not.toContain("Digenerate:");
    expect(markup).toContain("Ekspor Laba Rugi (CSV)");
    expect(markup).toContain("Ekspor Neraca (CSV)");
    expect(markup).toContain("Buat PDF");
    expect(markup).toContain('title="Berkas CSV: nilai dipisahkan koma"');
    expect(markup).toContain('title="Ekspor laporan Neraca + Laba Rugi siap cetak dalam format PDF (Portable Document Format)"');
  });
});

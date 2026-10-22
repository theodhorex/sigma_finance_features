import { describe, expect, it } from "vitest";
import { buildLaporanHtml, escapeHtml } from "@/app/components/pdf/buildLaporanHtml";
import type { LaporanPdfData } from "@/lib/types/laporan-pdf";

describe("escapeHtml", () => {
  it("meng-escape karakter berbahaya HTML", () => {
    expect(escapeHtml("<script>alert('xss')</script>")).toBe(
      "&lt;script&gt;alert(&#039;xss&#039;)&lt;/script&gt;"
    );
    expect(escapeHtml('foo & "bar"')).toBe("foo &amp; &quot;bar&quot;");
  });

  it("menangani nilai kosong atau null/undefined", () => {
    expect(escapeHtml("")).toBe("");
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });
});

describe("buildLaporanHtml", () => {
  const sampleData: LaporanPdfData = {
    generatedAt: "2026-10-21T02:00:00Z",
    period: { year: 2026, month: 10, label: "Oktober 2026" },
    neraca: {
      assets: [
        { label: "Kas Utama", amount: 5000000 },
        { label: "Piutang Usaha", amount: 1500000 },
      ],
      totalAssets: 6500000,
      liabilities: [
        { label: "Utang Dagang", amount: 2000000 },
      ],
      totalLiabilities: 2000000,
      equity: [
        { label: "Modal Pemilik", amount: 4000000 },
        { label: "Laba Ditahan", amount: 0 },
        { label: "Laba (Rugi) Berjalan", amount: 500000 },
      ],
      totalEquity: 4500000,
      liabilitiesPlusEquity: 6500000,
      isBalanced: true,
    },
    labaRugi: {
      revenue: [
        { label: "Penjualan Robot", amount: 1200000 },
      ],
      totalRevenue: 1200000,
      expense: [
        { label: "Beban Operasional", amount: 700000 },
      ],
      totalExpense: 700000,
      net: 500000,
    },
  };

  it("menghasilkan struktur HTML lengkap dengan header, neraca, laba rugi, footer tanda tangan, dan skrip cetak", () => {
    const html = buildLaporanHtml(sampleData);

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("SIGMA ICHIBOT");
    expect(html).toContain("Laporan Keuangan");
    expect(html).toContain("Periode: Oktober 2026");
    expect(html).toContain("Dibuat pada:");
    expect(html).toContain("Neraca (Laporan Posisi Keuangan)");
    expect(html).toContain("Laporan Laba Rugi");
    expect(html).toContain("Dibuat oleh,");
    expect(html).toContain("Diperiksa oleh,");
    expect(html).toContain("Disetujui oleh,");
    expect(html).toContain("window.onload");
    expect(html).toContain("window.print()");
    expect(html).toContain("@media print");
  });

  it("meng-escape XSS pada label kategori dan periode", () => {
    const xssData: LaporanPdfData = {
      ...sampleData,
      period: { year: 2026, month: 10, label: "<img src=x onerror=alert(1)>" },
      neraca: {
        ...sampleData.neraca,
        assets: [{ label: "<script>alert('xss-neraca')</script>", amount: 1000 }],
      },
      labaRugi: {
        ...sampleData.labaRugi,
        revenue: [{ label: "<svg onload=alert('xss-lr')>", amount: 2000 }],
      },
    };

    const html = buildLaporanHtml(xssData);

    expect(html).not.toContain("<script>alert('xss-neraca')</script>");
    expect(html).toContain("&lt;script&gt;alert(&#039;xss-neraca&#039;)&lt;/script&gt;");
    expect(html).not.toContain("<img src=x onerror=alert(1)>");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<svg onload=alert('xss-lr')>");
    expect(html).toContain("&lt;svg onload=alert(&#039;xss-lr&#039;)&gt;");
  });

  it("memformat rupiah id-ID dengan minus '-Rp ...' untuk saldo negatif", () => {
    const negativeData: LaporanPdfData = {
      ...sampleData,
      neraca: {
        ...sampleData.neraca,
        equity: [
          { label: "Laba (Rugi) Berjalan", amount: -250000 },
        ],
      },
      labaRugi: {
        ...sampleData.labaRugi,
        net: -250000,
      },
    };

    const html = buildLaporanHtml(negativeData);

    expect(html).toContain("-Rp 250.000");
    expect(html).toContain("red");
  });

  it("menampilkan baris 'Belum ada ...' bila daftar kategori kosong", () => {
    const emptyData: LaporanPdfData = {
      ...sampleData,
      neraca: {
        ...sampleData.neraca,
        assets: [],
        liabilities: [],
        equity: [],
      },
      labaRugi: {
        ...sampleData.labaRugi,
        revenue: [],
        expense: [],
      },
    };

    const html = buildLaporanHtml(emptyData);

    expect(html).toContain("Belum ada");
    expect(html).toContain("Belum ada data aset");
    expect(html).toContain("Belum ada data liabilitas");
    expect(html).toContain("Belum ada data ekuitas");
    expect(html).toContain("Belum ada data pendapatan");
    expect(html).toContain("Belum ada data beban");
  });

  it("menampilkan status keseimbangan neraca (isBalanced)", () => {
    const balancedHtml = buildLaporanHtml({
      ...sampleData,
      neraca: { ...sampleData.neraca, isBalanced: true },
    });
    expect(balancedHtml).toContain("Neraca Seimbang");

    const unbalancedHtml = buildLaporanHtml({
      ...sampleData,
      neraca: { ...sampleData.neraca, isBalanced: false },
    });
    expect(unbalancedHtml).toContain("Neraca Tidak Seimbang");
  });
});

describe("buildLaporanHtml mode tahun", () => {
  const neraca = {
    assets: [], totalAssets: 0, liabilities: [], totalLiabilities: 0,
    equity: [], totalEquity: 0, liabilitiesPlusEquity: 0, isBalanced: true,
  };
  const labaRugi = { revenue: [], totalRevenue: 0, expense: [], totalExpense: 0, net: 0 };

  it("menaruh halaman tiap bulan lebih dulu, lalu rincian satu tahun penuh paling bawah", () => {
    const html = buildLaporanHtml({
      generatedAt: "2026-10-21T02:00:00Z",
      period: { year: 2026, month: null, label: "Tahun 2026 (Januari - Desember)" },
      neraca,
      labaRugi,
      bulanan: [
        { month: 1, label: "Januari 2026", neraca, labaRugi },
        { month: 2, label: "Februari 2026", neraca, labaRugi },
      ],
    });
    const jan = html.indexOf("Rincian Bulan Januari 2026");
    const feb = html.indexOf("Rincian Bulan Februari 2026");
    const tahun = html.indexOf("Rincian Satu Tahun Penuh (2026)");
    expect(jan).toBeGreaterThan(-1);
    expect(feb).toBeGreaterThan(jan);
    expect(tahun).toBeGreaterThan(feb);
    expect(html.indexOf("Dibuat oleh,")).toBeGreaterThan(tahun);
  });
});

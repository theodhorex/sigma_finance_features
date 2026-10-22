import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  buildLaporanPdf,
  formatPeriodeLabel,
  parseLaporanPdfParams,
} from "@/lib/server/laporan-pdf";
import { ParamError } from "@/lib/server/params";
import { GET } from "@/app/api/reports/pdf/route";

vi.mock("server-only", () => ({}));
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock("@/lib/server/laporan", () => ({
  hitungNeraca: vi.fn(),
  hitungLabaRugi: vi.fn(),
}));

import { hitungLabaRugi, hitungNeraca } from "@/lib/server/laporan";

describe("lib/server/laporan-pdf", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("formatPeriodeLabel", () => {
    it("menghasilkan label periode dengan benar", () => {
      expect(formatPeriodeLabel(2026, 10)).toBe("Oktober 2026");
      expect(formatPeriodeLabel(2025, 1)).toBe("Januari 2025");
      expect(formatPeriodeLabel(2024, 12)).toBe("Desember 2024");
    });

    it("memberi label satu tahun penuh bila bulan null", () => {
      expect(formatPeriodeLabel(2026, null)).toBe("Tahun 2026 (Januari - Desember)");
    });

    it("melempar error jika bulan di luar 1-12", () => {
      expect(() => formatPeriodeLabel(2026, 0)).toThrow();
      expect(() => formatPeriodeLabel(2026, 13)).toThrow();
    });
  });

  describe("parseLaporanPdfParams", () => {
    const fixedNow = new Date("2026-10-20T10:00:00Z");

    it("menggunakan default bulan dan tahun sekarang bila kosong", () => {
      const res = parseLaporanPdfParams({ month: null, year: null }, fixedNow);
      expect(res).toEqual({ mode: "bulan", month: 10, year: 2026 });

      const resEmpty = parseLaporanPdfParams({ month: "", year: "" }, fixedNow);
      expect(resEmpty).toEqual({ mode: "bulan", month: 10, year: 2026 });
    });

    it("menerima mode tahun dan menolak mode tidak dikenal", () => {
      expect(parseLaporanPdfParams({ mode: "tahun", year: "2025" }, fixedNow)).toMatchObject({ mode: "tahun", year: 2025 });
      expect(() => parseLaporanPdfParams({ mode: "minggu" }, fixedNow)).toThrow(ParamError);
    });

    it("mem-parsing bulan dan tahun valid", () => {
      const res = parseLaporanPdfParams({ month: "5", year: "2025" }, fixedNow);
      expect(res).toEqual({ mode: "bulan", month: 5, year: 2025 });
    });

    it("melempar ParamError bila month bukan angka bulat", () => {
      expect(() => parseLaporanPdfParams({ month: "abc", year: "2026" }, fixedNow)).toThrow(ParamError);
      expect(() => parseLaporanPdfParams({ month: "10.5", year: "2026" }, fixedNow)).toThrow(ParamError);
    });

    it("melempar ParamError bila month di luar 1-12", () => {
      expect(() => parseLaporanPdfParams({ month: "0", year: "2026" }, fixedNow)).toThrow(ParamError);
      expect(() => parseLaporanPdfParams({ month: "13", year: "2026" }, fixedNow)).toThrow(ParamError);
    });

    it("melempar ParamError bila year bukan angka bulat atau di luar 2000-2100", () => {
      expect(() => parseLaporanPdfParams({ month: "10", year: "abc" }, fixedNow)).toThrow(ParamError);
      expect(() => parseLaporanPdfParams({ month: "10", year: "1999" }, fixedNow)).toThrow(ParamError);
      expect(() => parseLaporanPdfParams({ month: "10", year: "2101" }, fixedNow)).toThrow(ParamError);
    });
  });

  describe("buildLaporanPdf", () => {
    it("menghasilkan LaporanPdfData lengkap dan isBalanced true saat seimbang", async () => {
      vi.mocked(hitungNeraca).mockResolvedValueOnce({
        assets: [{ label: "Kas", amount: 1000 }],
        totalAssets: 1000,
        liabilities: [{ label: "Hutang", amount: 400 }],
        totalLiabilities: 400,
        equity: [
          { label: "Modal Pemilik", amount: 500 },
          { label: "Laba Ditahan", amount: 0 },
          { label: "Laba (Rugi) Berjalan", amount: 100 },
        ],
        totalEquity: 600,
        liabilitiesPlusEquity: 1000,
      });

      vi.mocked(hitungLabaRugi).mockResolvedValueOnce({
        revenue: [{ label: "Penjualan", amount: 150 }],
        totalRevenue: 150,
        incomeCount: 1,
        expense: [{ label: "Operasional", amount: 50 }],
        totalExpense: 50,
        expenseCount: 1,
        net: 100,
      });

      const res = await buildLaporanPdf(2026, 10);

      expect(hitungNeraca).toHaveBeenCalledWith(2026, 10);
      expect(hitungLabaRugi).toHaveBeenCalledWith(2026, 10, "all");
      expect(res.period).toEqual({
        year: 2026,
        month: 10,
        label: "Oktober 2026",
      });
      expect(res.neraca.isBalanced).toBe(true);
      expect(res.neraca.totalAssets).toBe(1000);
      expect(res.neraca.liabilitiesPlusEquity).toBe(1000);
      expect(res.labaRugi.net).toBe(100);
      expect(new Date(res.generatedAt).toISOString()).toBe(res.generatedAt);
    });

    it("menandai isBalanced false bila selisih >= 1", async () => {
      vi.mocked(hitungNeraca).mockResolvedValueOnce({
        assets: [{ label: "Kas", amount: 1000 }],
        totalAssets: 1000,
        liabilities: [{ label: "Hutang", amount: 400 }],
        totalLiabilities: 400,
        equity: [
          { label: "Modal Pemilik", amount: 500 },
          { label: "Laba Ditahan", amount: 0 },
          { label: "Laba (Rugi) Berjalan", amount: 98 },
        ],
        totalEquity: 598,
        liabilitiesPlusEquity: 998,
      });

      vi.mocked(hitungLabaRugi).mockResolvedValueOnce({
        revenue: [],
        totalRevenue: 0,
        incomeCount: 0,
        expense: [],
        totalExpense: 0,
        expenseCount: 0,
        net: 0,
      });

      const res = await buildLaporanPdf(2026, 10);
      expect(res.neraca.isBalanced).toBe(false);
    });
  });

  describe("buildLaporanPdf mode tahun", () => {
    const neraca = {
      assets: [], totalAssets: 0, liabilities: [], totalLiabilities: 0,
      equity: [], totalEquity: 0, liabilitiesPlusEquity: 0,
    };
    const labaRugi = { revenue: [], totalRevenue: 0, incomeCount: 0, expense: [], totalExpense: 0, expenseCount: 0, net: 0 };

    it("memuat rincian per bulan sampai bulan berjalan pada tahun ini", async () => {
      vi.mocked(hitungNeraca).mockResolvedValue(neraca);
      vi.mocked(hitungLabaRugi).mockResolvedValue(labaRugi);

      const res = await buildLaporanPdf(2026, null, new Date("2026-03-15T00:00:00Z"));

      expect(res.period.month).toBeNull();
      expect(res.bulanan?.map((b) => b.label)).toEqual(["Januari 2026", "Februari 2026", "Maret 2026"]);
      expect(hitungNeraca).toHaveBeenCalledWith(2026, null);
      expect(hitungNeraca).toHaveBeenCalledWith(2026, 2);
    });

    it("memuat 12 bulan untuk tahun lalu dan tanpa rincian pada mode bulan", async () => {
      vi.mocked(hitungNeraca).mockResolvedValue(neraca);
      vi.mocked(hitungLabaRugi).mockResolvedValue(labaRugi);

      expect((await buildLaporanPdf(2025, null, new Date("2026-03-15T00:00:00Z"))).bulanan).toHaveLength(12);
      expect((await buildLaporanPdf(2026, 3)).bulanan).toBeUndefined();
    });
  });

  describe("GET /api/reports/pdf route handler", () => {
    it("mengembalikan 200 dengan LaporanPdfData dan header Cache-Control: no-store", async () => {
      vi.mocked(hitungNeraca).mockResolvedValueOnce({
        assets: [{ label: "Kas", amount: 1000 }],
        totalAssets: 1000,
        liabilities: [{ label: "Hutang", amount: 400 }],
        totalLiabilities: 400,
        equity: [
          { label: "Modal Pemilik", amount: 600 },
        ],
        totalEquity: 600,
        liabilitiesPlusEquity: 1000,
      });

      vi.mocked(hitungLabaRugi).mockResolvedValueOnce({
        revenue: [],
        totalRevenue: 0,
        incomeCount: 0,
        expense: [],
        totalExpense: 0,
        expenseCount: 0,
        net: 0,
      });

      const req = new NextRequest("http://localhost:3000/api/reports/pdf?month=10&year=2026");
      const res = await GET(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      const json = await res.json();
      expect(json.period).toEqual({ year: 2026, month: 10, label: "Oktober 2026" });
      expect(json.neraca.totalAssets).toBe(1000);
      expect(json.neraca.isBalanced).toBe(true);
    });

    it("mengembalikan 400 saat month atau year tidak valid", async () => {
      const badReqs = [
        "http://localhost:3000/api/reports/pdf?month=0&year=2026",
        "http://localhost:3000/api/reports/pdf?month=13&year=2026",
        "http://localhost:3000/api/reports/pdf?month=10&year=abc",
      ];

      for (const url of badReqs) {
        const req = new NextRequest(url);
        const res = await GET(req);
        expect(res.status).toBe(400);
        const json = await res.json();
        expect(json.error).toBeDefined();
        expect(typeof json.error).toBe("string");
      }
    });

    it("mengembalikan 500 generik saat terjadi error tak terduga pada server", async () => {
      vi.mocked(hitungNeraca).mockRejectedValueOnce(new Error("DB failure"));

      const req = new NextRequest("http://localhost:3000/api/reports/pdf?month=10&year=2026");
      const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const res = await GET(req);
      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json).toEqual({ error: "Terjadi kesalahan pada server." });

      consoleErrorSpy.mockRestore();
    });
  });
});

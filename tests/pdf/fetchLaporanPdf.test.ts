import { describe, expect, it, vi, beforeEach } from "vitest";
import { fetchLaporanPdf } from "@/app/components/pdf/fetchLaporanPdf";
import type { LaporanPdfData } from "@/lib/types/laporan-pdf";

describe("fetchLaporanPdf", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("mengambil data laporan dengan parameter month dan year yang benar", async () => {
    const mockData: Partial<LaporanPdfData> = {
      generatedAt: "2026-10-21T02:00:00Z",
      period: { year: 2026, month: 10, label: "Oktober 2026" },
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockData,
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchLaporanPdf(10, 2026);

    expect(fetchMock).toHaveBeenCalledWith("/api/reports/pdf?month=10&year=2026");
    expect(result).toEqual(mockData);
  });

  it("memakai mode=tahun tanpa month bila bulan null", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal("fetch", fetchMock);
    await fetchLaporanPdf(null, 2026);
    expect(fetchMock).toHaveBeenCalledWith("/api/reports/pdf?mode=tahun&year=2026");
  });

  it("melempar pesan error dari respons JSON bila HTTP tidak ok", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: "Parameter month harus antara 1 dan 12." }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchLaporanPdf(13, 2026)).rejects.toThrow(
      "Parameter month harus antara 1 dan 12."
    );
  });

  it("memberikan pesan fallback bila respons non-ok tidak berisi JSON error", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("Invalid JSON");
      },
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchLaporanPdf(10, 2026)).rejects.toThrow(
      "Gagal mengambil data laporan (HTTP 500)."
    );
  });
});

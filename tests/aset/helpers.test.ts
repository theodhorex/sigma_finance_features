import { describe, expect, it } from "vitest";
import { calculateAsetPreview } from "@/app/aset-bersih/helpers";

describe("calculateAsetPreview edge cases", () => {
  it("handles 0 hargaBeli correctly without division by zero errors", () => {
    const res = calculateAsetPreview({
      hargaBeli: 0,
      nilaiResidu: 0,
      umurEkonomisThn: 5,
      tahunPembelian: "2024-01-01",
    });

    expect(res.isComplete).toBe(true);
    expect(res.nilaiBuku).toBe(0);
    expect(res.depresiasiBulanan).toBe(0);
    expect(res.persenPenyusutan).toBe(0);
  });

  it("handles negative or invalid umurEkonomis gracefully", () => {
    const res = calculateAsetPreview({
      hargaBeli: 10_000_000,
      nilaiResidu: 1_000_000,
      umurEkonomisThn: 0,
      tahunPembelian: "2024-01-01",
    });

    expect(res.isComplete).toBe(false);
    expect(res.status).toBe("BELUM_LENGKAP");
  });

  it("handles invalid date strings gracefully", () => {
    const res = calculateAsetPreview({
      hargaBeli: 10_000_000,
      nilaiResidu: 1_000_000,
      umurEkonomisThn: 5,
      tahunPembelian: "not-a-valid-date",
    });

    expect(res.isComplete).toBe(false);
    expect(res.status).toBe("BELUM_LENGKAP");
  });

  it("calculates exact depreciable base where hargaBeli === nilaiResidu", () => {
    const res = calculateAsetPreview({
      hargaBeli: 5_000_000,
      nilaiResidu: 5_000_000,
      umurEkonomisThn: 4,
      tahunPembelian: "2024-01-01",
    });

    expect(res.isComplete).toBe(true);
    expect(res.depresiasiBulanan).toBe(0);
    expect(res.nilaiBuku).toBe(5_000_000);
    expect(res.persenPenyusutan).toBe(0);
  });
});

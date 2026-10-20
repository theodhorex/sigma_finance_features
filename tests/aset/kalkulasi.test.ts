import { describe, expect, it } from "vitest";
import { calculateAsetPreview } from "@/app/aset-bersih/helpers";

describe("calculateAsetPreview", () => {
  it("returns incomplete status when required parameters are missing", () => {
    const res = calculateAsetPreview({
      hargaBeli: 10_000_000,
      nilaiResidu: null,
      umurEkonomisThn: null,
      tahunPembelian: null,
    });

    expect(res.isComplete).toBe(false);
    expect(res.status).toBe("BELUM_LENGKAP");
    expect(res.nilaiBuku).toBe(10_000_000);
    expect(res.depresiasiBulanan).toBe(0);
    expect(res.akumulasiDepresiasi).toBe(0);
  });

  it("calculates active straight-line depreciation accurately", () => {
    // Harga 12.000.000, residu 2.000.000 (dasar 10.000.000), umur 4 thn (48 bln).
    // Depresiasi per bulan = 10.000.000 / 48 = 208.333,33
    // Beli 2024-01-01, target 2024-06-01 -> 6 bulan terpakai.
    const res = calculateAsetPreview(
      {
        hargaBeli: 12_000_000,
        nilaiResidu: 2_000_000,
        umurEkonomisThn: 4,
        tahunPembelian: "2024-01-01",
      },
      new Date("2024-06-15T00:00:00Z")
    );

    expect(res.isComplete).toBe(true);
    expect(res.status).toBe("AKTIF");
    expect(res.bulanTerpakai).toBe(6);
    expect(Math.round(res.depresiasiBulanan)).toBe(208333);
    expect(Math.round(res.akumulasiDepresiasi)).toBe(1250000);
    expect(Math.round(res.nilaiBuku)).toBe(10750000);
    expect(res.persenPenyusutan).toBe(13); // 1.250.000 / 10.000.000 = 12.5% -> 13%
  });

  it("marks as HABIS_MANFAAT when bulanTerpakai >= umurEkonomis * 12", () => {
    // Umur 1 thn (12 bln), sudah lewat 24 bln
    const res = calculateAsetPreview(
      {
        hargaBeli: 5_000_000,
        nilaiResidu: 500_000,
        umurEkonomisThn: 1,
        tahunPembelian: "2020-01-01",
      },
      new Date("2024-01-01T00:00:00Z")
    );

    expect(res.status).toBe("HABIS_MANFAAT");
    expect(res.nilaiBuku).toBe(500_000); // stops at residu
    expect(res.persenPenyusutan).toBe(100);
  });

  it("marks as BELUM_MULAI when purchase date is in the future", () => {
    const res = calculateAsetPreview(
      {
        hargaBeli: 5_000_000,
        nilaiResidu: 500_000,
        umurEkonomisThn: 2,
        tahunPembelian: "2028-01-01",
      },
      new Date("2026-01-01T00:00:00Z")
    );

    expect(res.status).toBe("BELUM_MULAI");
    expect(res.depresiasiBulanan).toBe(0);
    expect(res.nilaiBuku).toBe(5_000_000);
  });
});

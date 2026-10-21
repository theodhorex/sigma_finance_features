import { describe, expect, it } from "vitest";
import {
  formatCutoffDisplay,
  getTodayCutoffString,
  isSaldoKasAwalEmpty,
  validateSaldoKasAwalInput,
} from "@/app/components/saldoKasAwalHelpers";

describe("saldo kas awal helpers", () => {
  describe("validateSaldoKasAwalInput", () => {
    it("returns error if nominal is negative", () => {
      const result = validateSaldoKasAwalInput({ nominal: -5000, cutoff: "2026-01-01" });
      expect(result.valid).toBe(false);
      expect(result.error).toBe("Nominal tidak boleh negatif.");
    });

    it("returns error if nominal is NaN", () => {
      const result = validateSaldoKasAwalInput({ nominal: "abc", cutoff: "2026-01-01" });
      expect(result.valid).toBe(false);
      expect(result.error).toBe("Nominal harus berupa angka valid.");
    });

    it("returns error if nominal > 0 but cutoff is empty", () => {
      const result = validateSaldoKasAwalInput({ nominal: 1000000, cutoff: "" });
      expect(result.valid).toBe(false);
      expect(result.error).toBe("Tanggal cutoff wajib diisi.");
    });

    it("returns error if cutoff is not a valid YYYY-MM-DD date", () => {
      const result = validateSaldoKasAwalInput({ nominal: 1000000, cutoff: "invalid-date" });
      expect(result.valid).toBe(false);
      expect(result.error).toBe("Format tanggal cutoff tidak valid (gunakan YYYY-MM-DD).");
    });

    it("accepts valid nominal > 0 and cutoff date", () => {
      const result = validateSaldoKasAwalInput({ nominal: 25000000, cutoff: "2026-01-15" });
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
      expect(result.nominal).toBe(25000000);
      expect(result.cutoff).toBe("2026-01-15");
    });

    it("accepts nominal 0 to delete/reset with fallback today cutoff if empty", () => {
      const result = validateSaldoKasAwalInput({ nominal: 0, cutoff: "" });
      expect(result.valid).toBe(true);
      expect(result.nominal).toBe(0);
      expect(result.cutoff).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  describe("formatCutoffDisplay", () => {
    it("returns dash for null or undefined or empty cutoff", () => {
      expect(formatCutoffDisplay(null)).toBe("—");
      expect(formatCutoffDisplay(undefined)).toBe("—");
      expect(formatCutoffDisplay("")).toBe("—");
    });

    it("formats valid YYYY-MM-DD date", () => {
      const formatted = formatCutoffDisplay("2026-01-01");
      expect(formatted).toContain("2026");
      expect(formatted).toContain("Jan");
    });
  });

  describe("isSaldoKasAwalEmpty", () => {
    it("returns true for null data or nominal 0", () => {
      expect(isSaldoKasAwalEmpty(null)).toBe(true);
      expect(isSaldoKasAwalEmpty({ nominal: 0, cutoff: null })).toBe(true);
      expect(isSaldoKasAwalEmpty({ nominal: 0, cutoff: "2026-01-01" })).toBe(true);
    });

    it("returns false when nominal > 0", () => {
      expect(isSaldoKasAwalEmpty({ nominal: 15000000, cutoff: "2026-01-01" })).toBe(false);
    });
  });

  describe("getTodayCutoffString", () => {
    it("returns current date in YYYY-MM-DD format", () => {
      const str = getTodayCutoffString();
      expect(str).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});

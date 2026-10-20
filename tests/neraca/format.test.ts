import { describe, expect, it } from "vitest";
import {
  formatNeracaSaldo,
  formatSaldoExplanation,
  getPilarTheme,
} from "@/app/neraca/lib/format";

describe("Neraca - Format Helpers", () => {
  describe("formatNeracaSaldo", () => {
    it("formats positive amounts into IDR correctly", () => {
      expect(formatNeracaSaldo(1500000)).toBe("Rp 1.500.000");
      expect(formatNeracaSaldo(0)).toBe("Rp 0");
    });

    it("formats negative amounts into IDR correctly with minus prefix", () => {
      expect(formatNeracaSaldo(-500000)).toBe("-Rp 500.000");
    });
  });

  describe("formatSaldoExplanation", () => {
    it("explains debit normal balance", () => {
      const normalDebit = formatSaldoExplanation(100000, "DEBIT");
      expect(normalDebit.isContra).toBe(false);
      expect(normalDebit.label).toContain("Normal (Debit)");

      const contraDebit = formatSaldoExplanation(-100000, "DEBIT");
      expect(contraDebit.isContra).toBe(true);
      expect(contraDebit.label).toContain("Kontra");
    });

    it("explains credit normal balance", () => {
      const normalKredit = formatSaldoExplanation(100000, "KREDIT");
      expect(normalKredit.isContra).toBe(false);
      expect(normalKredit.label).toContain("Normal (Kredit)");

      const contraKredit = formatSaldoExplanation(-100000, "KREDIT");
      expect(contraKredit.isContra).toBe(true);
      expect(contraKredit.label).toContain("Kontra");
    });
  });

  describe("getPilarTheme", () => {
    it("returns appropriate theme styling for each pilar", () => {
      const aset = getPilarTheme("aset");
      expect(aset.label).toBe("Aset");
      expect(aset.pilarEnum).toBe("ASET");
      expect(aset.accentColor).toBeDefined();

      const liab = getPilarTheme("liabilitas");
      expect(liab.label).toBe("Liabilitas");
      expect(liab.pilarEnum).toBe("LIABILITAS");

      const eku = getPilarTheme("ekuitas");
      expect(eku.label).toBe("Ekuitas");
      expect(eku.pilarEnum).toBe("EKUITAS");
    });
  });
});

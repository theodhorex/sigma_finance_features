import { describe, expect, it } from "vitest";
import {
  isValidPilar,
  validateCategoryForm,
} from "@/app/neraca/lib/validation";

describe("Neraca - Validation Helpers", () => {
  describe("isValidPilar", () => {
    it("accepts valid pillars: aset, liabilitas, ekuitas", () => {
      expect(isValidPilar("aset")).toBe(true);
      expect(isValidPilar("liabilitas")).toBe(true);
      expect(isValidPilar("ekuitas")).toBe(true);
    });

    it("rejects invalid pillars", () => {
      expect(isValidPilar("pendapatan")).toBe(false);
      expect(isValidPilar("beban")).toBe(false);
      expect(isValidPilar("")).toBe(false);
      expect(isValidPilar(null as unknown as string)).toBe(false);
      expect(isValidPilar(undefined as unknown as string)).toBe(false);
    });
  });

  describe("validateCategoryForm", () => {
    it("rejects empty or whitespace-only name", () => {
      const res = validateCategoryForm({ nama: "   ", urutan: 10 });
      expect(res.valid).toBe(false);
      expect(res.errors.nama).toBeDefined();
    });

    it("rejects name shorter than 2 chars or longer than 100 chars", () => {
      expect(validateCategoryForm({ nama: "A" }).valid).toBe(false);
      expect(validateCategoryForm({ nama: "x".repeat(101) }).valid).toBe(false);
    });

    it("accepts valid category name", () => {
      const res = validateCategoryForm({ nama: "Piutang Usaha" });
      expect(res.valid).toBe(true);
      expect(res.data?.nama).toBe("Piutang Usaha");
    });

    it("validates saldoNormal when provided", () => {
      const resValidDebit = validateCategoryForm({ nama: "Kas", saldoNormal: "DEBIT" });
      expect(resValidDebit.valid).toBe(true);
      expect(resValidDebit.data?.saldoNormal).toBe("DEBIT");

      const resValidKredit = validateCategoryForm({ nama: "Hutang", saldoNormal: "KREDIT" });
      expect(resValidKredit.valid).toBe(true);
      expect(resValidKredit.data?.saldoNormal).toBe("KREDIT");

      const resInvalid = validateCategoryForm({
        nama: "Kas",
        saldoNormal: "UNKNOWN" as unknown as "DEBIT",
      });
      expect(resInvalid.valid).toBe(false);
      expect(resInvalid.errors.saldoNormal).toBeDefined();
    });

    it("validates urutan as non-negative integer", () => {
      const resValid = validateCategoryForm({ nama: "Kas", urutan: 5 });
      expect(resValid.valid).toBe(true);
      expect(resValid.data?.urutan).toBe(5);

      const resString = validateCategoryForm({ nama: "Kas", urutan: "10" });
      expect(resString.valid).toBe(true);
      expect(resString.data?.urutan).toBe(10);

      const resNegative = validateCategoryForm({ nama: "Kas", urutan: -1 });
      expect(resNegative.valid).toBe(false);
      expect(resNegative.errors.urutan).toBeDefined();

      const resNonNumeric = validateCategoryForm({ nama: "Kas", urutan: "abc" });
      expect(resNonNumeric.valid).toBe(false);
      expect(resNonNumeric.errors.urutan).toBeDefined();
    });
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mockFindMany = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    kategoriTujuan: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
  },
}));

import {
  getAsetCategoryBySlug,
  matchAsetCategoryBySlug,
  slugifyAsetCategory,
} from "@/app/aset/slug";

describe("Aset Slug - slugifyAsetCategory", () => {
  it("converts normal category names to kebab-case", () => {
    expect(slugifyAsetCategory("Kas Berjalan")).toBe("kas-berjalan");
    expect(slugifyAsetCategory("Aset Tetap")).toBe("aset-tetap");
  });

  it("applies slug overrides for Akumulasi Penyusutan", () => {
    expect(slugifyAsetCategory("Akumulasi Penyusutan Aset Tetap")).toBe("akumulasi-penyusutan");
  });

  it("handles whitespace and special characters", () => {
    expect(slugifyAsetCategory("  Piutang (Usaha)  ")).toBe("piutang-usaha");
  });
});

describe("Aset Slug - matchAsetCategoryBySlug", () => {
  const categories = [
    "Kas Berjalan",
    "Aset Tetap",
    "Akumulasi Penyusutan Aset Tetap",
  ];

  it("matches valid slugs correctly", () => {
    expect(matchAsetCategoryBySlug(categories, "kas-berjalan")).toBe("Kas Berjalan");
    expect(matchAsetCategoryBySlug(categories, "aset-tetap")).toBe("Aset Tetap");
    expect(matchAsetCategoryBySlug(categories, "akumulasi-penyusutan")).toBe("Akumulasi Penyusutan Aset Tetap");
  });

  it("returns null for non-matching or empty slugs", () => {
    expect(matchAsetCategoryBySlug(categories, "unknown-slug")).toBeNull();
    expect(matchAsetCategoryBySlug(categories, "")).toBeNull();
  });
});

describe("Aset Slug - getAsetCategoryBySlug", () => {
  it("returns category if found in DB with ASET pilar", async () => {
    mockFindMany.mockResolvedValueOnce([
      { id: "1", nama: "Kas Berjalan", kategoriNeraca: "ASET", saldoNormal: "DEBIT" },
      { id: "2", nama: "Aset Tetap", kategoriNeraca: "ASET", saldoNormal: "DEBIT" },
    ]);

    const res = await getAsetCategoryBySlug("kas-berjalan");
    expect(res).not.toBeNull();
    expect(res?.nama).toBe("Kas Berjalan");
  });

  it("returns null if slug does not exist", async () => {
    mockFindMany.mockResolvedValueOnce([
      { id: "1", nama: "Kas Berjalan", kategoriNeraca: "ASET", saldoNormal: "DEBIT" },
    ]);

    const res = await getAsetCategoryBySlug("hutang-bank");
    expect(res).toBeNull();
  });
});

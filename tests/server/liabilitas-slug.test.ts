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
  getLiabilitasCategoryBySlug,
  matchCategoryBySlug,
  slugifyCategory,
} from "@/lib/server/liabilitas-slug";

describe("Liabilitas Slug - slugifyCategory", () => {
  it("converts category names to kebab-case slugs", () => {
    expect(slugifyCategory("Hutang Bank")).toBe("hutang-bank");
    expect(slugifyCategory("Hutang Usaha")).toBe("hutang-usaha");
    expect(slugifyCategory("Hutang Operasional")).toBe("hutang-operasional");
    expect(slugifyCategory("Hutang Pajak")).toBe("hutang-pajak");
    expect(slugifyCategory("Hutang Perorangan")).toBe("hutang-perorangan");
  });

  it("handles special characters and extra spaces cleanly", () => {
    expect(slugifyCategory("  Hutang (Lain-lain)  ")).toBe("hutang-lain-lain");
    expect(slugifyCategory("Hutang / Biaya")).toBe("hutang-biaya");
  });

  it("applies slug overrides if configured", () => {
    expect(slugifyCategory("Akumulasi Penyusutan Aset Tetap")).toBe("akumulasi-penyusutan");
    expect(slugifyCategory("Laba (Rugi) Berjalan diadjust")).toBe("laba-berjalan");
  });
});

describe("Liabilitas Slug - matchCategoryBySlug", () => {
  const categories = [
    "Hutang Bank",
    "Hutang Usaha",
    "Hutang Pajak",
    "Hutang Operasional",
    "Hutang Perorangan",
  ];

  it("finds the exact category name given a valid slug", () => {
    expect(matchCategoryBySlug(categories, "hutang-bank")).toBe("Hutang Bank");
    expect(matchCategoryBySlug(categories, "hutang-usaha")).toBe("Hutang Usaha");
    expect(matchCategoryBySlug(categories, "hutang-pajak")).toBe("Hutang Pajak");
  });

  it("returns null when slug does not match any category", () => {
    expect(matchCategoryBySlug(categories, "tidak-ada")).toBeNull();
    expect(matchCategoryBySlug(categories, "")).toBeNull();
    expect(matchCategoryBySlug(categories, "random-slug")).toBeNull();
  });
});

describe("Liabilitas Slug - getLiabilitasCategoryBySlug (DB query)", () => {
  it("resolves slug to category name via database query", async () => {
    mockFindMany.mockResolvedValueOnce([
      { nama: "Hutang Bank" },
      { nama: "Hutang Usaha" },
    ]);

    const result = await getLiabilitasCategoryBySlug("hutang-bank");
    expect(result).toBe("Hutang Bank");
  });

  it("returns null if category slug does not exist in database", async () => {
    mockFindMany.mockResolvedValueOnce([
      { nama: "Hutang Bank" },
      { nama: "Hutang Usaha" },
    ]);

    const result = await getLiabilitasCategoryBySlug("kategori-palsu");
    expect(result).toBeNull();
  });
});

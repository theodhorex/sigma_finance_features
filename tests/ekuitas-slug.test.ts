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
  getEkuitasCategoryBySlug,
  matchEkuitasCategoryBySlug,
  slugifyEkuitasCategory,
} from "@/app/ekuitas/slug";

describe("Ekuitas Slug - slugifyEkuitasCategory", () => {
  it("converts normal category names to kebab-case", () => {
    expect(slugifyEkuitasCategory("Modal Pemilik")).toBe("modal-pemilik");
    expect(slugifyEkuitasCategory("Laba Ditahan")).toBe("laba-ditahan");
  });

  it("applies slug overrides for Laba Berjalan", () => {
    expect(slugifyEkuitasCategory("Laba (Rugi) Berjalan diadjust")).toBe("laba-berjalan");
  });
});

describe("Ekuitas Slug - matchEkuitasCategoryBySlug", () => {
  const categories = [
    "Modal Pemilik",
    "Laba Ditahan",
    "Laba (Rugi) Berjalan diadjust",
  ];

  it("matches valid slugs correctly", () => {
    expect(matchEkuitasCategoryBySlug(categories, "modal-pemilik")).toBe("Modal Pemilik");
    expect(matchEkuitasCategoryBySlug(categories, "laba-ditahan")).toBe("Laba Ditahan");
    expect(matchEkuitasCategoryBySlug(categories, "laba-berjalan")).toBe("Laba (Rugi) Berjalan diadjust");
  });

  it("returns null for non-matching slugs", () => {
    expect(matchEkuitasCategoryBySlug(categories, "random-slug")).toBeNull();
    expect(matchEkuitasCategoryBySlug(categories, "")).toBeNull();
  });
});

describe("Ekuitas Slug - getEkuitasCategoryBySlug", () => {
  it("returns category if found in DB with EKUITAS pilar", async () => {
    mockFindMany.mockResolvedValueOnce([
      { id: "e1", nama: "Modal Pemilik", kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" },
      { id: "e2", nama: "Laba Ditahan", kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" },
    ]);

    const res = await getEkuitasCategoryBySlug("modal-pemilik");
    expect(res).not.toBeNull();
    expect(res?.nama).toBe("Modal Pemilik");
  });

  it("returns null if slug does not exist", async () => {
    mockFindMany.mockResolvedValueOnce([
      { id: "e1", nama: "Modal Pemilik", kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" },
    ]);

    const res = await getEkuitasCategoryBySlug("kas-berjalan");
    expect(res).toBeNull();
  });
});

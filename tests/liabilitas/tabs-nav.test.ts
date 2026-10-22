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

import { isRouteTabActive } from "@/app/components/ui/RouteTabs";
import { LIABILITAS_RINGKASAN_PATH, LIABILITAS_TABS, resolveLiabilitasTabPath } from "@/app/liabilitas/tabs";
import { susunTabPilar } from "@/lib/server/kategori-tab";

describe("resolveLiabilitasTabPath", () => {
  it("mengembalikan alamat ringkasan untuk /liabilitas/ringkasan", () => {
    expect(resolveLiabilitasTabPath("/liabilitas/ringkasan")).toBe(LIABILITAS_RINGKASAN_PATH);
    expect(resolveLiabilitasTabPath("/liabilitas/ringkasan/")).toBe(LIABILITAS_RINGKASAN_PATH);
    expect(resolveLiabilitasTabPath("/liabilitas/ringkasan?month=3")).toBe(LIABILITAS_RINGKASAN_PATH);
  });

  it("mengembalikan alamat kategori untuk halaman kategori yang dikenal", () => {
    const slugKategori = ["hutang-bank", "hutang-pajak"];
    expect(resolveLiabilitasTabPath("/liabilitas/hutang-bank", slugKategori)).toBe("/liabilitas/hutang-bank");
    expect(resolveLiabilitasTabPath("/liabilitas/hutang-pajak/", slugKategori)).toBe("/liabilitas/hutang-pajak");
    expect(resolveLiabilitasTabPath("/liabilitas/hutang-pajak?month=5", slugKategori)).toBe("/liabilitas/hutang-pajak");
  });

  it("mengembalikan /liabilitas untuk halaman kategori yang tidak dikenal atau tanpa daftar slug", () => {
    expect(resolveLiabilitasTabPath("/liabilitas/hutang-bank")).toBe("/liabilitas");
    expect(resolveLiabilitasTabPath("/liabilitas/racun-lain", ["hutang-bank"])).toBe("/liabilitas");
  });

  it("mengembalikan alamat apa adanya untuk alamat di luar /liabilitas", () => {
    expect(resolveLiabilitasTabPath("/arsip/jurnal")).toBe("/arsip/jurnal");
  });
});

function labelAktif(pathname: string, slugKategori: string[] = []): string[] {
  const items = susunTabPilar({
    tabTetap: LIABILITAS_TABS,
    basePath: "/liabilitas",
    kategoriAktif: slugKategori.map((slug) => ({ nama: slug, slug })),
  });
  const current = resolveLiabilitasTabPath(pathname, slugKategori);
  return items.filter((tab) => isRouteTabActive(tab, current)).map((tab) => tab.label);
}

describe("LIABILITAS_TABS", () => {
  it("menyimpan dua tab tetap pilar liabilitas sesuai spesifikasi", () => {
    expect(LIABILITAS_TABS).toEqual([
      { href: "/liabilitas", label: "Daftar Hutang" },
      { href: "/liabilitas/ringkasan", label: "Ringkasan Neraca" },
    ]);
  });

  it("mengaktifkan hanya Daftar Hutang pada daftar hutang itu sendiri", () => {
    expect(labelAktif("/liabilitas")).toEqual(["Daftar Hutang"]);
    expect(labelAktif("/liabilitas/")).toEqual(["Daftar Hutang"]);
    expect(labelAktif("/liabilitas?month=5&year=2026")).toEqual(["Daftar Hutang"]);
  });

  it("mengaktifkan hanya Ringkasan Neraca pada /liabilitas/ringkasan", () => {
    expect(labelAktif("/liabilitas/ringkasan")).toEqual(["Ringkasan Neraca"]);
    expect(labelAktif("/liabilitas/ringkasan/?month=3")).toEqual(["Ringkasan Neraca"]);
  });

  it("halaman kategori mengaktifkan tab kategorinya sendiri, bukan Daftar Hutang", () => {
    const slugKategori = ["hutang-bank", "hutang-pajak"];
    expect(labelAktif("/liabilitas/hutang-bank", slugKategori)).toEqual(["hutang-bank"]);
    expect(labelAktif("/liabilitas/hutang-pajak?status=AKTIF", slugKategori)).toEqual(["hutang-pajak"]);
    expect(labelAktif("/liabilitas/hutang-lama", slugKategori)).toEqual(["Daftar Hutang"]);
  });
});

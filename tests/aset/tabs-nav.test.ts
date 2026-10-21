import { describe, expect, it } from "vitest";
import { isRouteTabActive } from "@/app/components/ui/RouteTabs";
import { ASET_TABS, buildRedirectUrl } from "@/app/aset/tabs";

describe("ASET_TABS", () => {
  it("mendefinisikan 5 tab pilar aset sesuai spesifikasi", () => {
    expect(ASET_TABS).toHaveLength(5);
    expect(ASET_TABS[0]).toEqual({ href: "/aset", label: "Ringkasan" });
    expect(ASET_TABS[1]).toEqual({ href: "/aset/kas-berjalan", label: "Kas Berjalan" });
    expect(ASET_TABS[2]).toEqual({ href: "/aset/inventaris", label: "Inventaris dan Penyusutan" });
    expect(ASET_TABS[3]).toEqual({ href: "/aset/aset-tetap", label: "Aset Tetap" });
    expect(ASET_TABS[4]).toEqual({ href: "/aset/akumulasi-penyusutan", label: "Akumulasi Penyusutan" });
  });

  it("mengaktifkan tab yang sesuai dengan alamat aktif", () => {
    // /aset -> Ringkasan aktif
    expect(isRouteTabActive(ASET_TABS[0], "/aset")).toBe(true);
    expect(isRouteTabActive(ASET_TABS[1], "/aset")).toBe(false);
    expect(isRouteTabActive(ASET_TABS[2], "/aset")).toBe(false);

    // /aset/kas-berjalan -> Kas Berjalan aktif
    expect(isRouteTabActive(ASET_TABS[0], "/aset/kas-berjalan")).toBe(false);
    expect(isRouteTabActive(ASET_TABS[1], "/aset/kas-berjalan")).toBe(true);

    // /aset/inventaris -> Inventaris aktif
    expect(isRouteTabActive(ASET_TABS[2], "/aset/inventaris")).toBe(true);

    // /aset/aset-tetap -> Aset Tetap aktif
    expect(isRouteTabActive(ASET_TABS[3], "/aset/aset-tetap")).toBe(true);

    // /aset/akumulasi-penyusutan -> Akumulasi Penyusutan aktif
    expect(isRouteTabActive(ASET_TABS[4], "/aset/akumulasi-penyusutan")).toBe(true);

    // Rute lain di bawah /aset tidak mengaktifkan kelima tab
    for (const tab of ASET_TABS) {
      expect(isRouteTabActive(tab, "/aset/kategori-lain")).toBe(false);
    }
  });

  it("tetap aktif saat ada query string atau trailing slash", () => {
    expect(isRouteTabActive(ASET_TABS[0], "/aset/")).toBe(true);
    expect(isRouteTabActive(ASET_TABS[0], "/aset?month=5&year=2026")).toBe(true);
    expect(isRouteTabActive(ASET_TABS[2], "/aset/inventaris/?status=AKTIF")).toBe(true);
  });
});

describe("buildRedirectUrl", () => {
  it("mengembalikan basePath jika tidak ada searchParams", () => {
    expect(buildRedirectUrl("/aset")).toBe("/aset");
    expect(buildRedirectUrl("/aset/inventaris", undefined)).toBe("/aset/inventaris");
    expect(buildRedirectUrl("/aset", {})).toBe("/aset");
  });

  it("meneruskan query parameters dari objek searchParams", () => {
    const url = buildRedirectUrl("/aset", {
      month: "10",
      year: "2026",
    });
    expect(url).toBe("/aset?month=10&year=2026");
  });

  it("meneruskan query parameters dengan array dan membersihkan undefined/null", () => {
    const url = buildRedirectUrl("/aset/inventaris", {
      year: "2025",
      status: "AKTIF",
      q: "laptop",
      empty: undefined,
      multi: ["a", "b"],
    });
    expect(url).toBe("/aset/inventaris?year=2025&status=AKTIF&q=laptop&multi=a&multi=b");
  });

  it("mendukung URLSearchParams", () => {
    const sp = new URLSearchParams();
    sp.set("q", "meja");
    sp.set("page", "2");
    expect(buildRedirectUrl("/aset/inventaris", sp)).toBe("/aset/inventaris?q=meja&page=2");
  });

  it("mendukung raw query string", () => {
    expect(buildRedirectUrl("/aset", "?month=3&year=2026")).toBe("/aset?month=3&year=2026");
    expect(buildRedirectUrl("/aset", "month=3&year=2026")).toBe("/aset?month=3&year=2026");
    expect(buildRedirectUrl("/aset", "")).toBe("/aset");
  });
});

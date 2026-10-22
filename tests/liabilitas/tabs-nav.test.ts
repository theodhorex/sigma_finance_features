import { describe, expect, it } from "vitest";
import { isRouteTabActive } from "@/app/components/ui/RouteTabs";
import { LIABILITAS_TABS, resolveLiabilitasTabPath } from "@/app/liabilitas/tabs";

function activeLabels(pathname: string): string[] {
  const current = resolveLiabilitasTabPath(pathname);
  return LIABILITAS_TABS.filter((tab) => isRouteTabActive(tab, current)).map((tab) => tab.label);
}

describe("LIABILITAS_TABS", () => {
  it("mendefinisikan dua tab pilar liabilitas sesuai spesifikasi", () => {
    expect(LIABILITAS_TABS).toEqual([
      { href: "/liabilitas", label: "Daftar Hutang" },
      { href: "/liabilitas/ringkasan", label: "Ringkasan Neraca" },
    ]);
  });

  it("mengaktifkan Daftar Hutang pada /liabilitas dan seluruh halaman kategori", () => {
    expect(activeLabels("/liabilitas")).toEqual(["Daftar Hutang"]);
    expect(activeLabels("/liabilitas/")).toEqual(["Daftar Hutang"]);
    expect(activeLabels("/liabilitas?month=5&year=2026")).toEqual(["Daftar Hutang"]);
    expect(activeLabels("/liabilitas/hutang-bank")).toEqual(["Daftar Hutang"]);
    expect(activeLabels("/liabilitas/hutang-pajak/")).toEqual(["Daftar Hutang"]);
  });

  it("mengaktifkan hanya Ringkasan Neraca pada /liabilitas/ringkasan", () => {
    expect(activeLabels("/liabilitas/ringkasan")).toEqual(["Ringkasan Neraca"]);
    expect(activeLabels("/liabilitas/ringkasan/")).toEqual(["Ringkasan Neraca"]);
    expect(activeLabels("/liabilitas/ringkasan?month=3")).toEqual(["Ringkasan Neraca"]);
  });
});

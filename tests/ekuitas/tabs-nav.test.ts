import { describe, expect, it } from "vitest";
import { isRouteTabActive } from "@/app/components/ui/RouteTabs";
import { EKUITAS_TABS } from "@/app/ekuitas/tabs";

describe("EKUITAS_TABS", () => {
  it("mendefinisikan empat tab pilar ekuitas sesuai spesifikasi", () => {
    expect(EKUITAS_TABS).toEqual([
      { href: "/ekuitas", label: "Ringkasan" },
      { href: "/ekuitas/modal-pemilik", label: "Modal Pemilik" },
      { href: "/ekuitas/laba-ditahan", label: "Laba Ditahan" },
      { href: "/ekuitas/laba-berjalan", label: "Laba Berjalan" },
    ]);
  });

  it("mengaktifkan tepat satu tab untuk setiap alamat tab", () => {
    for (const tab of EKUITAS_TABS) {
      const aktif = EKUITAS_TABS.filter((t) => isRouteTabActive(t, tab.href));
      expect(aktif).toEqual([tab]);
    }
  });

  it("Ringkasan tidak ikut aktif pada halaman kategori dan tetap aktif dengan kueri", () => {
    expect(isRouteTabActive(EKUITAS_TABS[0], "/ekuitas/modal-pemilik")).toBe(false);
    expect(isRouteTabActive(EKUITAS_TABS[0], "/ekuitas?month=5&year=2026")).toBe(true);
    expect(isRouteTabActive(EKUITAS_TABS[2], "/ekuitas/laba-ditahan/?q=a")).toBe(true);
  });
});

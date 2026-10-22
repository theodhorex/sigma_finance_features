import { describe, expect, it } from "vitest";
import {
  buildSidebar,
  isAsetRouteActive,
  isEkuitasRouteActive,
  isLiabilitasRouteActive,
  LABEL_DISPLAY_MAP,
  OLD_SIDEBAR_ROUTES,
} from "@/app/components/sidebarModel";
import { routeTitle } from "@/app/components/AppShell";
import { ASET_TABS } from "@/app/aset/tabs";
import { LIABILITAS_TABS } from "@/app/liabilitas/tabs";
import { EKUITAS_TABS } from "@/app/ekuitas/tabs";

describe("sidebarModel", () => {
  it("menjadikan Aset, Liabilitas, dan Ekuitas masing-masing satu tautan dan total tautan sidebar menjadi 9", () => {
    const sidebar = buildSidebar();
    const hrefs = sidebar.allLinks.map((l) => l.href);

    expect(hrefs).toContain("/aset");
    expect(hrefs).toContain("/liabilitas");
    expect(hrefs).toContain("/ekuitas");
    expect(hrefs.length).toBe(9);
  });

  it("tidak lagi memiliki akordeon dan tidak menautkan rute lama /neraca/<pilar>", () => {
    const sidebar = buildSidebar();
    for (const group of sidebar.groups) {
      expect(group).not.toHaveProperty("accordions");
    }
    expect(sidebar.allLinks.map((l) => l.href).some((h) => h.startsWith("/neraca/"))).toBe(false);
  });

  it("semua tujuan navigasi lama tetap terjangkau lewat sidebar, tab, atau tabel ringkasan", () => {
    const reachable = new Set<string>([
      ...buildSidebar().allLinks.map((l) => l.href),
      ...ASET_TABS.map((t) => t.href),
      ...LIABILITAS_TABS.map((t) => t.href),
      ...EKUITAS_TABS.map((t) => t.href),
    ]);
    // Dialihkan ke halaman baru (alamat lama tetap berfungsi lewat redirect).
    const redirected: Record<string, string> = {
      "/aset-bersih": "/aset/inventaris",
      "/neraca/aset": "/aset",
      "/neraca/liabilitas": "/liabilitas/ringkasan",
      "/neraca/ekuitas": "/ekuitas",
    };
    for (const route of OLD_SIDEBAR_ROUTES) {
      // Halaman kategori Liabilitas dijangkau lewat tabel Ringkasan Neraca (dan tetap beralamat sama).
      if (route.startsWith("/liabilitas/")) continue;
      const target = redirected[route] ?? route;
      expect(reachable.has(target), `${route} -> ${target}`).toBe(true);
    }
  });

  it("semua 5 pos Aset tetap terjangkau melalui tab antarmuka", () => {
    const tabHrefs = ASET_TABS.map((t) => t.href);
    expect(tabHrefs).toContain("/aset");
    expect(tabHrefs).toContain("/aset/kas-berjalan");
    expect(tabHrefs).toContain("/aset/inventaris");
    expect(tabHrefs).toContain("/aset/aset-tetap");
    expect(tabHrefs).toContain("/aset/akumulasi-penyusutan");
  });

  it("tidak memiliki duplikasi alamat URL pada seluruh struktur sidebar", () => {
    const sidebar = buildSidebar();
    const hrefs = sidebar.allLinks.map((l) => l.href);
    const uniqueHrefs = new Set(hrefs);
    expect(hrefs.length).toBe(uniqueHrefs.size);
  });

  it("menghasilkan struktur kelompok yang sesuai spesifikasi", () => {
    const sidebar = buildSidebar();

    // Dashboard di atas tanpa judul kelompok
    const dashboardGroup = sidebar.groups.find((g) => g.id === "dashboard");
    expect(dashboardGroup).toBeDefined();
    expect(dashboardGroup?.title).toBeUndefined();
    expect(dashboardGroup?.items?.[0].href).toBe("/");

    // Kelompok Input Data
    const inputGroup = sidebar.groups.find((g) => g.id === "input-data");
    expect(inputGroup).toBeDefined();
    expect(inputGroup?.title).toBe("INPUT DATA");
    expect(inputGroup?.items?.map((i) => i.href)).toEqual(["/pencatatan", "/rules-kategori"]);
    expect(inputGroup?.items?.find((i) => i.href === "/rules-kategori")?.label).toBe("Aturan Kategorisasi");

    // Kelompok Transaksi
    const transaksiGroup = sidebar.groups.find((g) => g.id === "transaksi");
    expect(transaksiGroup).toBeDefined();
    expect(transaksiGroup?.title).toBe("TRANSAKSI");
    expect(transaksiGroup?.items?.map((i) => i.href)).toEqual([
      "/pemasukan",
      "/pengeluaran",
      "/pindah-akun",
    ]);

    // Kelompok Posisi Keuangan: tiga tautan pilar tunggal tanpa akordeon
    const posGroup = sidebar.groups.find((g) => g.id === "posisi-keuangan");
    expect(posGroup).toBeDefined();
    expect(posGroup?.title).toBe("POSISI KEUANGAN");
    expect(posGroup?.items).toEqual([
      { label: "Aset", href: "/aset" },
      { label: "Liabilitas", href: "/liabilitas" },
      { label: "Ekuitas", href: "/ekuitas" },
    ]);
  });

  it("menyediakan kamus pemetaan label baku", () => {
    expect(LABEL_DISPLAY_MAP["Akumulasi Penyusutan Aset Tetap"]).toBe("Akumulasi Penyusutan");
    expect(LABEL_DISPLAY_MAP["Laba (Rugi) Berjalan diadjust"]).toBe("Laba (Rugi) Berjalan Disesuaikan");
  });

  it("isAsetRouteActive mengaktifkan menu Aset untuk seluruh rute aset dan pengalihan", () => {
    expect(isAsetRouteActive("/aset")).toBe(true);
    expect(isAsetRouteActive("/aset/kas-berjalan")).toBe(true);
    expect(isAsetRouteActive("/aset/inventaris")).toBe(true);
    expect(isAsetRouteActive("/aset/aset-tetap")).toBe(true);
    expect(isAsetRouteActive("/aset/akumulasi-penyusutan")).toBe(true);
    expect(isAsetRouteActive("/aset-bersih")).toBe(true);
    expect(isAsetRouteActive("/neraca/aset")).toBe(true);
    expect(isAsetRouteActive("/aset-bersih?year=2025")).toBe(true);
    expect(isAsetRouteActive("/neraca/aset/")).toBe(true);

    expect(isAsetRouteActive("/liabilitas")).toBe(false);
    expect(isAsetRouteActive("/neraca/liabilitas")).toBe(false);
    expect(isAsetRouteActive("/neraca/ekuitas")).toBe(false);
    expect(isAsetRouteActive("/")).toBe(false);
  });

  it("isLiabilitasRouteActive mengaktifkan menu Liabilitas untuk seluruh rute pilar dan rute lama", () => {
    expect(isLiabilitasRouteActive("/liabilitas")).toBe(true);
    expect(isLiabilitasRouteActive("/liabilitas/")).toBe(true);
    expect(isLiabilitasRouteActive("/liabilitas/ringkasan")).toBe(true);
    expect(isLiabilitasRouteActive("/liabilitas/hutang-bank")).toBe(true);
    expect(isLiabilitasRouteActive("/liabilitas?month=5&year=2026")).toBe(true);
    expect(isLiabilitasRouteActive("/neraca/liabilitas")).toBe(true);

    expect(isLiabilitasRouteActive("/")).toBe(false);
    expect(isLiabilitasRouteActive("/aset")).toBe(false);
    expect(isLiabilitasRouteActive("/neraca/ekuitas")).toBe(false);
    expect(isLiabilitasRouteActive("/liabilitasku")).toBe(false);
  });

  it("isEkuitasRouteActive mengaktifkan menu Ekuitas untuk seluruh rute pilar dan rute lama", () => {
    expect(isEkuitasRouteActive("/ekuitas")).toBe(true);
    expect(isEkuitasRouteActive("/ekuitas/modal-pemilik")).toBe(true);
    expect(isEkuitasRouteActive("/ekuitas/laba-berjalan/?q=a")).toBe(true);
    expect(isEkuitasRouteActive("/neraca/ekuitas")).toBe(true);

    expect(isEkuitasRouteActive("/")).toBe(false);
    expect(isEkuitasRouteActive("/liabilitas")).toBe(false);
    expect(isEkuitasRouteActive("/neraca/liabilitas")).toBe(false);
    expect(isEkuitasRouteActive("/neraca/aset")).toBe(false);
  });
});

describe("routeTitle", () => {
  it("menghasilkan judul yang tepat untuk rute pilar liabilitas dan ekuitas", () => {
    expect(routeTitle("/liabilitas")).toBe("Liabilitas");
    expect(routeTitle("/liabilitas/ringkasan")).toBe("Liabilitas · Ringkasan Neraca");
    expect(routeTitle("/liabilitas/ringkasan/")).toBe("Liabilitas · Ringkasan Neraca");
    expect(routeTitle("/liabilitas/hutang-bank")).toBe("Liabilitas · Hutang Bank");
    expect(routeTitle("/ekuitas")).toBe("Ekuitas");
    expect(routeTitle("/ekuitas/modal-pemilik")).toBe("Ekuitas · Modal Pemilik");
    expect(routeTitle("/ekuitas/laba-berjalan")).toBe("Ekuitas · Laba Berjalan");
  });

  it("menghasilkan judul yang tepat untuk rute baru dan pilar aset", () => {
    expect(routeTitle("/aset")).toBe("Aset");
    expect(routeTitle("/aset/inventaris")).toBe("Aset · Inventaris dan Penyusutan");
    expect(routeTitle("/aset/kas-berjalan")).toBe("Aset · Kas Berjalan");
    expect(routeTitle("/aset/aset-tetap")).toBe("Aset · Aset Tetap");
    expect(routeTitle("/aset/akumulasi-penyusutan")).toBe("Aset · Akumulasi Penyusutan");
  });
});

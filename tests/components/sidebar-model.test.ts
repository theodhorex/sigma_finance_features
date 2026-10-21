import { describe, expect, it } from "vitest";
import type { NavigationResponse } from "@/lib/types/dashboard";
import {
  buildSidebar,
  groupAktif,
  isAsetRouteActive,
  LABEL_DISPLAY_MAP,
} from "@/app/components/sidebarModel";
import { routeTitle } from "@/app/components/AppShell";
import { ASET_TABS } from "@/app/aset/tabs";

const MOCK_API_GROUPS: NavigationResponse["groups"] = [
  {
    key: "aset",
    label: "Aset",
    items: [
      { label: "Kas Berjalan", href: "/aset/kas-berjalan" },
      { label: "Aset Tetap", href: "/aset/aset-tetap" },
      { label: "Akumulasi Penyusutan Aset Tetap", href: "/aset/akumulasi-penyusutan" },
    ],
  },
  {
    key: "liabilitas",
    label: "Liabilitas",
    items: [
      { label: "Hutang Bank", href: "/liabilitas/hutang-bank" },
      { label: "Hutang Perorangan", href: "/liabilitas/hutang-perorangan" },
      { label: "Hutang Usaha", href: "/liabilitas/hutang-usaha" },
      { label: "Hutang Operasional", href: "/liabilitas/hutang-operasional" },
      { label: "Hutang Pajak", href: "/liabilitas/hutang-pajak" },
    ],
  },
  {
    key: "ekuitas",
    label: "Ekuitas",
    items: [
      { label: "Modal Pemilik", href: "/ekuitas/modal-pemilik" },
      { label: "Laba Ditahan", href: "/ekuitas/laba-ditahan" },
      { label: "Laba (Rugi) Berjalan diadjust", href: "/ekuitas/laba-berjalan" },
    ],
  },
];

describe("sidebarModel", () => {
  it("menjadikan Aset satu tautan ke /aset dan total tautan sidebar menjadi 18", () => {
    const sidebar = buildSidebar(MOCK_API_GROUPS);
    const hrefs = sidebar.allLinks.map((l) => l.href);

    expect(hrefs).toContain("/aset");
    expect(hrefs).toContain("/liabilitas");
    expect(hrefs.length).toBe(18);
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
    const sidebar = buildSidebar(MOCK_API_GROUPS);
    const hrefs = sidebar.allLinks.map((l) => l.href);
    const uniqueHrefs = new Set(hrefs);
    expect(hrefs.length).toBe(uniqueHrefs.size);
  });

  it("menghasilkan struktur kelompok dan akordeon yang sesuai spesifikasi", () => {
    const sidebar = buildSidebar(MOCK_API_GROUPS);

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

    // Kelompok Posisi Keuangan: 1 tautan Aset dan 2 akordeon (Liabilitas & Ekuitas)
    const posGroup = sidebar.groups.find((g) => g.id === "posisi-keuangan");
    expect(posGroup).toBeDefined();
    expect(posGroup?.title).toBe("POSISI KEUANGAN");
    expect(posGroup?.items?.[0]).toEqual({ label: "Aset", href: "/aset" });
    expect(posGroup?.accordions?.length).toBe(2);

    const liabilitasAcc = posGroup?.accordions?.find((a) => a.key === "liabilitas");
    expect(liabilitasAcc?.items[0]).toEqual({
      label: "Daftar Hutang",
      href: "/liabilitas",
      title: "Daftar Hutang",
    });
    expect(liabilitasAcc?.items[1]).toEqual({
      label: "Daftar Akun Liabilitas",
      href: "/neraca/liabilitas",
      title: "Daftar Akun Liabilitas",
    });

    const ekuitasAcc = posGroup?.accordions?.find((a) => a.key === "ekuitas");
    expect(ekuitasAcc?.items[0]).toEqual({
      label: "Daftar Akun Ekuitas",
      href: "/neraca/ekuitas",
      title: "Daftar Akun Ekuitas",
    });
  });

  it("menerapkan kamus pemetaan label baku dan mempersingkat teks panjang dengan atribut title", () => {
    const sidebar = buildSidebar(MOCK_API_GROUPS);
    const posGroup = sidebar.groups.find((g) => g.id === "posisi-keuangan");

    const ekuitasAcc = posGroup?.accordions?.find((a) => a.key === "ekuitas");
    const labaBerjalan = ekuitasAcc?.items.find((i) => i.href === "/ekuitas/laba-berjalan");
    expect(labaBerjalan?.label).toBe("Laba (Rugi) Berjalan Disesuaikan");
    expect(labaBerjalan?.title).toBe("Laba (Rugi) Berjalan diadjust");

    expect(LABEL_DISPLAY_MAP["Akumulasi Penyusutan Aset Tetap"]).toBe("Akumulasi Penyusutan");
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

  it("groupAktif membuka akordeon Liabilitas/Ekuitas dan mengabaikan rute Aset (bukan akordeon)", () => {
    // Aset bukan akordeon -> return null
    expect(groupAktif("/aset")).toBeNull();
    expect(groupAktif("/aset-bersih")).toBeNull();
    expect(groupAktif("/neraca/aset")).toBeNull();
    expect(groupAktif("/aset/kas-berjalan")).toBeNull();

    // Liabilitas
    expect(groupAktif("/liabilitas")).toBe("liabilitas");
    expect(groupAktif("/neraca/liabilitas")).toBe("liabilitas");
    expect(groupAktif("/liabilitas/hutang-bank")).toBe("liabilitas");
    expect(groupAktif("/liabilitas/hutang-usaha")).toBe("liabilitas");

    // Ekuitas
    expect(groupAktif("/neraca/ekuitas")).toBe("ekuitas");
    expect(groupAktif("/ekuitas/modal-pemilik")).toBe("ekuitas");
    expect(groupAktif("/ekuitas/laba-berjalan")).toBe("ekuitas");

    // Bawaan tertutup (null) untuk halaman di luar akordeon
    expect(groupAktif("/")).toBeNull();
    expect(groupAktif("/pencatatan")).toBeNull();
    expect(groupAktif("/rules-kategori")).toBeNull();
  });
});

describe("routeTitle", () => {
  it("menghasilkan judul yang tepat untuk rute baru dan pilar aset", () => {
    expect(routeTitle("/aset")).toBe("Aset");
    expect(routeTitle("/aset/inventaris")).toBe("Aset · Inventaris dan Penyusutan");
    expect(routeTitle("/aset/kas-berjalan")).toBe("Aset · Kas Berjalan");
    expect(routeTitle("/aset/aset-tetap")).toBe("Aset · Aset Tetap");
    expect(routeTitle("/aset/akumulasi-penyusutan")).toBe("Aset · Akumulasi Penyusutan");
  });
});

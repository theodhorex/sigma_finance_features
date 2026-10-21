import type { NavigationResponse } from "@/lib/types/dashboard";

export type AccordionKey = "liabilitas" | "ekuitas";

export interface NavItem {
  label: string;
  href: string;
  title?: string;
  icon?: string;
}

export interface NavAccordion {
  key: AccordionKey;
  label: string;
  items: NavItem[];
}

export interface NavGroup {
  id: string;
  title?: string;
  items?: NavItem[];
  accordions?: NavAccordion[];
}

export interface SidebarStructure {
  groups: NavGroup[];
  allLinks: NavItem[];
}

/**
 * Daftar 21 tautan navigasi sebelum perombakan (berdasarkan Audit 31 Bagian 1.1).
 * Seluruh pos neraca Aset kini dipusatkan di /aset dan dapat dijangkau lewat tab antarmuka.
 */
export const OLD_SIDEBAR_ROUTES = [
  "/",
  "/pencatatan",
  "/pemasukan",
  "/pengeluaran",
  "/aset-bersih",
  "/pindah-akun",
  "/rules-kategori",
  "/neraca/aset",
  "/aset/kas-berjalan",
  "/aset/aset-tetap",
  "/aset/akumulasi-penyusutan",
  "/neraca/liabilitas",
  "/liabilitas/hutang-bank",
  "/liabilitas/hutang-perorangan",
  "/liabilitas/hutang-usaha",
  "/liabilitas/hutang-operasional",
  "/liabilitas/hutang-pajak",
  "/neraca/ekuitas",
  "/ekuitas/modal-pemilik",
  "/ekuitas/laba-ditahan",
  "/ekuitas/laba-berjalan",
] as const;

/**
 * Kamus pemetaan label tampilan ringkas berbahasa Indonesia baku.
 * Menggantikan istilah tidak baku dan mempersingkat teks panjang yang berpotensi terpotong di layar.
 */
export const LABEL_DISPLAY_MAP: Record<string, string> = {
  "Akumulasi Penyusutan Aset Tetap": "Akumulasi Penyusutan",
  "Laba (Rugi) Berjalan diadjust": "Laba (Rugi) Berjalan Disesuaikan",
  "Total Aset bersih dan Penyusutan": "Aset Bersih",
  "Rules Kategori": "Aturan Kategorisasi",
};

/**
 * Menentukan apakah tautan Aset di sidebar harus aktif.
 * Aktif untuk semua rute /aset/**, /aset-bersih, dan /neraca/aset.
 */
export function isAsetRouteActive(pathname: string): boolean {
  const p = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  return (
    p === "/aset" ||
    p.startsWith("/aset/") ||
    p === "/aset-bersih" ||
    p.startsWith("/aset-bersih/") ||
    p === "/neraca/aset" ||
    p.startsWith("/neraca/aset/")
  );
}

/**
 * Menentukan akordeon mana yang harus terbuka berdasarkan pathname aktif.
 * Bawaannya tertutup (mengembalikan null) jika rute aktif tidak berada di dalam pos neraca.
 */
export function groupAktif(
  pathname: string,
  apiGroups?: NavigationResponse["groups"]
): AccordionKey | null {
  const p = pathname.split("?")[0].replace(/\/$/, "") || "/";

  if (p === "/liabilitas" || p === "/neraca/liabilitas" || p.startsWith("/liabilitas/")) {
    return "liabilitas";
  }
  if (p === "/neraca/ekuitas" || p.startsWith("/ekuitas/")) {
    return "ekuitas";
  }

  if (apiGroups) {
    for (const g of apiGroups) {
      if (g.key === "liabilitas" || g.key === "ekuitas") {
        if (g.items.some((item) => item.href === p || p.startsWith(`${item.href}/`))) {
          return g.key;
        }
      }
    }
  }

  return null;
}

/**
 * Membangun struktur data sidebar lengkap sesuai keputusan perombakan Fase 4 Bagian 1.
 * Bagian Aset menjadi SATU tautan tunggal ke /aset.
 */
export function buildSidebar(apiGroups: NavigationResponse["groups"] = []): SidebarStructure {
  const liabilitasGroup = apiGroups.find((g) => g.key === "liabilitas");
  const ekuitasGroup = apiGroups.find((g) => g.key === "ekuitas");

  const buildItemsFromApi = (
    items: { label: string; href: string }[] | undefined,
    existingHrefs: Set<string>
  ): NavItem[] => {
    if (!items) return [];
    const list: NavItem[] = [];
    for (const item of items) {
      if (existingHrefs.has(item.href)) continue;
      existingHrefs.add(item.href);
      const display = LABEL_DISPLAY_MAP[item.label] ?? item.label;
      list.push({
        label: display,
        href: item.href,
        title: item.label,
      });
    }
    return list;
  };

  const liabilitasHrefs = new Set<string>(["/liabilitas", "/neraca/liabilitas"]);
  const liabilitasAccordion: NavAccordion = {
    key: "liabilitas",
    label: "Liabilitas",
    items: [
      {
        label: "Daftar Hutang",
        href: "/liabilitas",
        title: "Daftar Hutang",
      },
      {
        label: "Daftar Akun Liabilitas",
        href: "/neraca/liabilitas",
        title: "Daftar Akun Liabilitas",
      },
      ...buildItemsFromApi(liabilitasGroup?.items, liabilitasHrefs),
    ],
  };

  const ekuitasHrefs = new Set<string>(["/neraca/ekuitas"]);
  const ekuitasAccordion: NavAccordion = {
    key: "ekuitas",
    label: "Ekuitas",
    items: [
      {
        label: "Daftar Akun Ekuitas",
        href: "/neraca/ekuitas",
        title: "Daftar Akun Ekuitas",
      },
      ...buildItemsFromApi(ekuitasGroup?.items, ekuitasHrefs),
    ],
  };

  const groups: NavGroup[] = [
    {
      id: "dashboard",
      items: [{ label: "Dashboard", href: "/", icon: "Grid" }],
    },
    {
      id: "input-data",
      title: "INPUT DATA",
      items: [
        { label: "Pencatatan", href: "/pencatatan", icon: "FileUp" },
        {
          label: "Aturan Kategorisasi",
          href: "/rules-kategori",
          icon: "Tag",
          title: "Aturan Kategorisasi",
        },
      ],
    },
    {
      id: "transaksi",
      title: "TRANSAKSI",
      items: [
        { label: "Pemasukan", href: "/pemasukan", icon: "TrendUp" },
        { label: "Pengeluaran", href: "/pengeluaran", icon: "TrendDown" },
        { label: "Pindah Akun", href: "/pindah-akun", icon: "Swap" },
      ],
    },
    {
      id: "posisi-keuangan",
      title: "POSISI KEUANGAN",
      items: [
        { label: "Aset", href: "/aset" },
      ],
      accordions: [liabilitasAccordion, ekuitasAccordion],
    },
  ];

  const allLinks: NavItem[] = [];
  const seenAll = new Set<string>();

  for (const g of groups) {
    if (g.items) {
      for (const item of g.items) {
        if (!seenAll.has(item.href)) {
          seenAll.add(item.href);
          allLinks.push(item);
        }
      }
    }
    if (g.accordions) {
      for (const acc of g.accordions) {
        for (const item of acc.items) {
          if (!seenAll.has(item.href)) {
            seenAll.add(item.href);
            allLinks.push(item);
          }
        }
      }
    }
  }

  return { groups, allLinks };
}

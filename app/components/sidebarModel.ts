export interface NavItem {
  label: string;
  href: string;
  title?: string;
  icon?: string;
}

export interface NavGroup {
  id: string;
  title?: string;
  items?: NavItem[];
}

export interface SidebarStructure {
  groups: NavGroup[];
  allLinks: NavItem[];
}

/**
 * Daftar 21 tautan navigasi sebelum perombakan (berdasarkan Audit 31 Bagian 1.1).
 * Seluruh pos neraca Aset, Liabilitas, dan Ekuitas kini masing-masing dipusatkan di satu tautan
 * (/aset, /liabilitas, /ekuitas) dan dapat dijangkau lewat tab antarmuka atau tabel ringkasan.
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

/** Memeriksa apakah alamat berada di bawah salah satu awalan (pada batas segmen alamat). */
function isUnderAny(pathname: string, roots: readonly string[]): boolean {
  const p = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  return roots.some((root) => p === root || p.startsWith(`${root}/`));
}

/**
 * Menentukan apakah tautan Liabilitas di sidebar harus aktif.
 * Aktif untuk semua rute /liabilitas/** dan rute lama /neraca/liabilitas.
 */
export function isLiabilitasRouteActive(pathname: string): boolean {
  return isUnderAny(pathname, ["/liabilitas", "/neraca/liabilitas"]);
}

/**
 * Menentukan apakah tautan Ekuitas di sidebar harus aktif.
 * Aktif untuk semua rute /ekuitas/** dan rute lama /neraca/ekuitas.
 */
export function isEkuitasRouteActive(pathname: string): boolean {
  return isUnderAny(pathname, ["/ekuitas", "/neraca/ekuitas"]);
}

/**
 * Membangun struktur data sidebar lengkap sesuai keputusan perombakan Fase 4.
 * Aset, Liabilitas, dan Ekuitas masing-masing menjadi SATU tautan tunggal.
 */
export function buildSidebar(): SidebarStructure {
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
        { label: "Liabilitas", href: "/liabilitas" },
        { label: "Ekuitas", href: "/ekuitas" },
      ],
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
  }

  return { groups, allLinks };
}

/** Pos warna sebuah alamat: tema terang memberi tiap pos akuntansi satu rona yang konsisten (sidebar, tab, tombol, kepala halaman). */
export type PosWarna = "umum" | "pemasukan" | "pengeluaran" | "pindah" | "aset" | "liabilitas" | "ekuitas";

export function pilarOf(pathname: string): PosWarna {
  const first = pathname.split("?")[0].split("/").filter(Boolean)[0];
  switch (first) {
    case "pemasukan":
    case "pengeluaran":
    case "aset":
    case "liabilitas":
    case "ekuitas":
      return first;
    case "pindah-akun":
      return "pindah";
    case "aset-bersih":
      return "aset";
    case "neraca": {
      const second = pathname.split("?")[0].split("/").filter(Boolean)[1];
      return second === "aset" || second === "liabilitas" || second === "ekuitas" ? second : "umum";
    }
    default:
      return "umum";
  }
}

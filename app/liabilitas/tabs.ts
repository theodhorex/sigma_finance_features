import type { RouteTabItem } from "@/app/components/ui/RouteTabs";

export const LIABILITAS_RINGKASAN_PATH = "/liabilitas/ringkasan";

export const LIABILITAS_TABS: RouteTabItem[] = [
  { href: "/liabilitas", label: "Daftar Hutang" },
  { href: LIABILITAS_RINGKASAN_PATH, label: "Ringkasan Neraca" },
];

/**
 * Menentukan alamat yang dipakai untuk menandai tab aktif.
 * Halaman kategori (/liabilitas/<slug>) tampil sebagai bagian dari "Daftar Hutang",
 * sedangkan /liabilitas/ringkasan tetap menjadi tab "Ringkasan Neraca".
 */
export function resolveLiabilitasTabPath(pathname: string): string {
  const path = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  if (path === LIABILITAS_RINGKASAN_PATH || path.startsWith(`${LIABILITAS_RINGKASAN_PATH}/`)) {
    return LIABILITAS_RINGKASAN_PATH;
  }
  if (path.startsWith("/liabilitas/")) return "/liabilitas";
  return path;
}

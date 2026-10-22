import type { RouteTabItem } from "@/app/components/ui/RouteTabs";

export const LIABILITAS_RINGKASAN_PATH = "/liabilitas/ringkasan";

export const LIABILITAS_TABS: RouteTabItem[] = [
  { href: "/liabilitas", label: "Daftar Hutang" },
  { href: LIABILITAS_RINGKASAN_PATH, label: "Ringkasan Neraca" },
];

/**
 * Menentukan alamat yang dipakai untuk menandai tab aktif.
 * Halaman kategori (/liabilitas/<slug> yang terdapat dalam slugKategori) mengaktifkan
 * tab kategorinya sendiri; selain itu /liabilitas/<apa pun> tetap bagian dari "Daftar Hutang",
 * dan /liabilitas/ringkasan tetap menjadi tab "Ringkasan Neraca".
 */
export function resolveLiabilitasTabPath(pathname: string, slugKategori: string[] = []): string {
  const path = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  if (path === LIABILITAS_RINGKASAN_PATH || path.startsWith(`${LIABILITAS_RINGKASAN_PATH}/`)) {
    return LIABILITAS_RINGKASAN_PATH;
  }
  if (path.startsWith("/liabilitas/")) {
    const segmen = path.slice("/liabilitas/".length).split("/")[0];
    if (segmen && slugKategori.includes(segmen)) return path;
    return "/liabilitas";
  }
  return path;
}

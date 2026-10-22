import type { RouteTabItem } from "@/app/components/ui/RouteTabs";

export const EKUITAS_TABS: RouteTabItem[] = [
  { href: "/ekuitas", label: "Ringkasan" },
  { href: "/ekuitas/modal-pemilik", label: "Modal Pemilik" },
  { href: "/ekuitas/laba-ditahan", label: "Laba Ditahan" },
  { href: "/ekuitas/laba-berjalan", label: "Laba Berjalan" },
];

/** Label tampilan untuk nama kategori di database yang berbeda dengan label lama yang biasa ditampilkan. */
export const EKUITAS_LABEL_OVERRIDE: Record<string, string> = {
  "Laba (Rugi) Berjalan diadjust": "Laba Berjalan",
};

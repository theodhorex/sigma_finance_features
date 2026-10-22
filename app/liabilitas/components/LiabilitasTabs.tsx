"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { RouteTabs, type RouteTabItem } from "@/app/components/ui/RouteTabs";
import { LIABILITAS_TABS, resolveLiabilitasTabPath } from "../tabs";

/** Baris tab liabilitas; daftarnya disusun di server (berisi kategori terkini) sedangkan alamat aktif dibaca di sini. */
export default function LiabilitasTabs({ items, slugKategori = [] }: {
  items?: RouteTabItem[];
  slugKategori?: string[];
}) {
  const pathname = usePathname();
  const daftar = items ?? LIABILITAS_TABS;
  return (
    <RouteTabs
      accessibleLabel="Bagian Liabilitas"
      items={daftar}
      currentPath={resolveLiabilitasTabPath(pathname, slugKategori)}
    />
  );
}

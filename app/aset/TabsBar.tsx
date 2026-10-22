import { connection } from "next/server";
import { NeracaKategori } from "@prisma/client";
import { PathRouteTabs } from "@/app/components/ui/PathRouteTabs";
import { ambilKategoriPilar, susunTabPilar } from "@/lib/server/kategori-tab";
import { ASET_TABS } from "./tabs";

/** Baris tab aset: tab tetap lama ditambah satu tab per kategori aset aktif dari database. */
export default async function AsetTabsBar() {
  let items = ASET_TABS;
  try {
    await connection();
    const kategoriAktif = await ambilKategoriPilar(NeracaKategori.ASET);
    items = susunTabPilar({ tabTetap: ASET_TABS, basePath: "/aset", kategoriAktif });
  } catch {
    items = ASET_TABS; // Database gagal dibaca: tampilkan tab tetap lama, bukan galat.
  }
  return <PathRouteTabs accessibleLabel="Bagian Aset" items={items} />;
}

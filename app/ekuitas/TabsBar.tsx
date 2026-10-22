import { connection } from "next/server";
import { NeracaKategori } from "@prisma/client";
import { PathRouteTabs } from "@/app/components/ui/PathRouteTabs";
import { ambilKategoriPilar, susunTabPilar } from "@/lib/server/kategori-tab";
import { EKUITAS_TABS, EKUITAS_LABEL_OVERRIDE } from "./tabs";

/** Baris tab ekuitas: Ringkasan tetap ditambah satu tab per kategori ekuitas aktif dari database. */
export default async function EkuitasTabsBar() {
  let items = EKUITAS_TABS;
  try {
    await connection();
    const kategoriAktif = await ambilKategoriPilar(NeracaKategori.EKUITAS);
    // Tab tetap ekuitas hanya Ringkasan; Modal Pemilik, Laba Ditahan, dan Laba Berjalan kini ikut dari database.
    items = susunTabPilar({
      tabTetap: EKUITAS_TABS.slice(0, 1),
      basePath: "/ekuitas",
      kategoriAktif,
      labelOverride: EKUITAS_LABEL_OVERRIDE,
    });
  } catch {
    items = EKUITAS_TABS; // Database gagal dibaca: tampilkan tab tetap lama, bukan galat.
  }
  return <PathRouteTabs accessibleLabel="Bagian Ekuitas" items={items} />;
}

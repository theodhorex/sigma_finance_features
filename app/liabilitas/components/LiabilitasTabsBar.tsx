import { connection } from "next/server";
import { NeracaKategori } from "@prisma/client";
import { ambilKategoriPilar, susunTabPilar } from "@/lib/server/kategori-tab";
import { LIABILITAS_TABS } from "../tabs";
import LiabilitasTabs from "./LiabilitasTabs";

/** Baris tab liabilitas: tab tetap lama ditambah satu tab per kategori liabilitas aktif dari database. */
export default async function LiabilitasTabsBar() {
  let items = LIABILITAS_TABS;
  let slugKategori: string[] = [];
  try {
    await connection();
    const kategoriAktif = await ambilKategoriPilar(NeracaKategori.LIABILITAS);
    items = susunTabPilar({ tabTetap: LIABILITAS_TABS, basePath: "/liabilitas", kategoriAktif });
    slugKategori = kategoriAktif.map((kategori) => kategori.slug);
  } catch {
    items = LIABILITAS_TABS; // Database gagal dibaca: tampilkan tab tetap lama, bukan galat.
  }
  return <LiabilitasTabs items={items} slugKategori={slugKategori} />;
}

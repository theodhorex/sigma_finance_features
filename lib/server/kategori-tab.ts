import "server-only";

import { NeracaKategori } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { slugifyAsetCategory } from "@/app/aset/slug";
import { slugifyEkuitasCategory } from "@/app/ekuitas/slug";
import { slugifyCategory as slugifyLiabilitasCategory } from "@/lib/server/liabilitas-slug";
import type { RouteTabItem } from "@/app/components/ui/RouteTabs";

/** Kategori tujuan aktif satu pilar yang siap dijadikan tab. */
export interface KategoriTabInfo {
  nama: string;
  slug: string;
}

/** Menghasilkan slug URL kategori memakai fungsi slug yang sama dengan halaman [slug] pilar itu. */
function slugifyPilar(pilar: NeracaKategori, nama: string): string {
  switch (pilar) {
    case NeracaKategori.ASET:
      return slugifyAsetCategory(nama);
    case NeracaKategori.LIABILITAS:
      return slugifyLiabilitasCategory(nama);
    case NeracaKategori.EKUITAS:
      return slugifyEkuitasCategory(nama);
  }
}

/** Mengambil kategori tujuan aktif milik satu pilar dari database, terurut urutan lalu nama. */
export async function ambilKategoriPilar(pilar: NeracaKategori): Promise<KategoriTabInfo[]> {
  const rows = await prisma.kategoriTujuan.findMany({
    where: { isActive: true, kategoriNeraca: pilar },
    orderBy: [{ urutan: "asc" }, { nama: "asc" }],
    select: { nama: true },
  });

  return rows
    .map((row) => ({ nama: row.nama, slug: slugifyPilar(pilar, row.nama) }))
    .filter((kategori) => kategori.slug);
}

/** Menggabungkan tab tetap dan tab kategori dari database tanpa I/O (fungsi murni, diuji di tests/). */
export function susunTabPilar({ tabTetap, basePath, kategoriAktif, labelOverride }: {
  tabTetap: RouteTabItem[];
  basePath: string;
  kategoriAktif: KategoriTabInfo[];
  labelOverride?: Record<string, string>;
}): RouteTabItem[] {
  const akar = basePath.replace(/\/+$/, "");
  const slugTercakup = new Set(
    tabTetap
      .filter((tab) => tab.href.replace(/\/+$/, "") !== akar)
      .map((tab) => tab.href.replace(/\/+$/, "").split("/").pop())
      .filter((slug): slug is string => Boolean(slug))
  );

  const hasil = [...tabTetap];
  for (const kategori of kategoriAktif) {
    if (!kategori.slug || slugTercakup.has(kategori.slug)) continue;
    slugTercakup.add(kategori.slug);
    hasil.push({
      href: `${akar}/${kategori.slug}`,
      label: labelOverride?.[kategori.nama] ?? kategori.nama,
    });
  }
  return hasil;
}

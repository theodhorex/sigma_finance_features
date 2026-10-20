import "server-only";
import { prisma } from "@/lib/prisma";

const SLUG_OVERRIDE: Record<string, string> = {
  "Akumulasi Penyusutan Aset Tetap": "akumulasi-penyusutan",
  "Laba (Rugi) Berjalan diadjust": "laba-berjalan",
};

/** Menghasilkan slug URL yang konsisten dengan getNavigation() di dashboard. */
export function slugifyCategory(name: string): string {
  if (SLUG_OVERRIDE[name]) return SLUG_OVERRIDE[name];
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Mencari nama kategori dari daftar kategori berdasarkan slug. */
export function matchCategoryBySlug(categories: string[], targetSlug: string): string | null {
  if (!targetSlug || !targetSlug.trim()) return null;
  const normalized = targetSlug.toLowerCase().trim();
  for (const cat of categories) {
    if (slugifyCategory(cat) === normalized) {
      return cat;
    }
  }
  return null;
}

/** Mengambil nama kategori liabilitas aktif dari database berdasarkan slug URL. */
export async function getLiabilitasCategoryBySlug(slug: string): Promise<string | null> {
  const rows = await prisma.kategoriTujuan.findMany({
    where: { isActive: true, kategoriNeraca: "LIABILITAS" },
    select: { nama: true },
  });
  return matchCategoryBySlug(
    rows.map((r) => r.nama),
    slug
  );
}

/** Mengambil semua kategori liabilitas aktif beserta slugnya. */
export async function getAllLiabilitasCategories(): Promise<Array<{ nama: string; slug: string }>> {
  const rows = await prisma.kategoriTujuan.findMany({
    where: { isActive: true, kategoriNeraca: "LIABILITAS" },
    orderBy: [{ urutan: "asc" }, { nama: "asc" }],
    select: { nama: true },
  });
  return rows.map((r) => ({
    nama: r.nama,
    slug: slugifyCategory(r.nama),
  }));
}

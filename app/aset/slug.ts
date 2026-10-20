import { prisma } from "@/lib/prisma";
import type { PosisiMutasi } from "@prisma/client";

export const SLUG_OVERRIDE: Record<string, string> = {
  "Akumulasi Penyusutan Aset Tetap": "akumulasi-penyusutan",
  "Laba (Rugi) Berjalan diadjust": "laba-berjalan",
};

export function slugifyAsetCategory(name: string): string {
  if (SLUG_OVERRIDE[name]) return SLUG_OVERRIDE[name];
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function matchAsetCategoryBySlug(categories: string[], targetSlug: string): string | null {
  if (!targetSlug || !targetSlug.trim()) return null;
  const normalized = targetSlug.toLowerCase().trim();
  for (const cat of categories) {
    if (slugifyAsetCategory(cat) === normalized) {
      return cat;
    }
  }
  return null;
}

export interface AsetCategoryInfo {
  id: string;
  nama: string;
  kategoriNeraca: string;
  saldoNormal: PosisiMutasi;
}

export async function getAsetCategoryBySlug(slug: string): Promise<AsetCategoryInfo | null> {
  if (!slug || !slug.trim()) return null;
  const rows = await prisma.kategoriTujuan.findMany({
    where: { isActive: true, kategoriNeraca: "ASET" },
    select: { id: true, nama: true, kategoriNeraca: true, saldoNormal: true },
  });

  const normalized = slug.toLowerCase().trim();
  const matched = rows.find((r) => slugifyAsetCategory(r.nama) === normalized);
  return matched ?? null;
}

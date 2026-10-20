import { prisma } from "@/lib/prisma";
import type { PosisiMutasi } from "@prisma/client";

export const SLUG_OVERRIDE: Record<string, string> = {
  "Akumulasi Penyusutan Aset Tetap": "akumulasi-penyusutan",
  "Laba (Rugi) Berjalan diadjust": "laba-berjalan",
};

export function slugifyEkuitasCategory(name: string): string {
  if (SLUG_OVERRIDE[name]) return SLUG_OVERRIDE[name];
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function matchEkuitasCategoryBySlug(categories: string[], targetSlug: string): string | null {
  if (!targetSlug || !targetSlug.trim()) return null;
  const normalized = targetSlug.toLowerCase().trim();
  for (const cat of categories) {
    if (slugifyEkuitasCategory(cat) === normalized) {
      return cat;
    }
  }
  return null;
}

export interface EkuitasCategoryInfo {
  id: string;
  nama: string;
  kategoriNeraca: string;
  saldoNormal: PosisiMutasi;
}

export async function getEkuitasCategoryBySlug(slug: string): Promise<EkuitasCategoryInfo | null> {
  if (!slug || !slug.trim()) return null;
  const rows = await prisma.kategoriTujuan.findMany({
    where: { isActive: true, kategoriNeraca: "EKUITAS" },
    select: { id: true, nama: true, kategoriNeraca: true, saldoNormal: true },
  });

  const normalized = slug.toLowerCase().trim();
  const matched = rows.find((r) => slugifyEkuitasCategory(r.nama) === normalized);
  return matched ?? null;
}

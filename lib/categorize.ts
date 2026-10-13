import { prisma } from "@/lib/prisma";
import { UploadType } from "@prisma/client";

interface Rule {
  keyword: string;
  targetValue: string;
  priority: number;
}

/**
 * Cari rule yang cocok dari deskripsi teks.
 * Matching case-insensitive. Jika ada >1 match, prioritas tertinggi + keyword terpanjang menang.
 */
export function applyRules(description: string, rules: Rule[]): string | null {
  if (!description || rules.length === 0) return null;
  const desc = description.toLowerCase();
  const matches = rules.filter((r) => desc.includes(r.keyword.toLowerCase()));
  if (matches.length === 0) return null;
  matches.sort(
    (a, b) =>
      b.priority - a.priority || b.keyword.length - a.keyword.length
  );
  return matches[0].targetValue;
}

/**
 * Ambil semua rules aktif dari DB, di-cache per request.
 */
export async function fetchActiveRules(type: UploadType) {
  return prisma.categorizationRule.findMany({
    where: { type, isActive: true },
    select: { keyword: true, targetValue: true, priority: true },
    orderBy: [{ priority: "desc" }, { keyword: "asc" }],
  });
}

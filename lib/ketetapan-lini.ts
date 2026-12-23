// Ketetapan per lini dengan pewarisan (Tahap 69 Langkah 9): nilai lini bila ada, selain itu nilai bawaan (tabel Ketetapan).
export const KUNCI_PER_LINI = ["batas_aset", "umur_bulan"] as const;
export type KunciPerLini = (typeof KUNCI_PER_LINI)[number];

export type PetaLini = Map<string, Map<string, number>>; // companyId -> kunci -> nilai

export function pilihNilai(bawaan: number, lini: PetaLini, companyId: string | null | undefined, kunci: KunciPerLini): number {
  return (companyId ? lini.get(companyId)?.get(kunci) : undefined) ?? bawaan;
}

export async function muatPetaLini(tx: { ketetapanLini: { findMany: () => Promise<{ companyId: string; kunci: string; nilai: string }[]> } }): Promise<PetaLini> {
  const peta: PetaLini = new Map();
  for (const r of await tx.ketetapanLini.findMany()) {
    const n = Number(r.nilai);
    if (!Number.isFinite(n)) continue;
    const m = peta.get(r.companyId) ?? new Map<string, number>(); m.set(r.kunci, n); peta.set(r.companyId, m);
  }
  return peta;
}

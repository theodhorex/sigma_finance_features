import { prisma } from "@/lib/prisma";
import {
  UploadType,
  NeracaKategori,
  LogikaPerhitungan,
  CategorizationRule,
} from "@prisma/client";

export interface Rule {
  keyword: string;
  targetValue: string;
  priority: number;
}

/**
 * Interface rule lengkap 7 field bisnis neraca + field operasional (targetValue, priority)
 */
export interface CategorizationRuleFull {
  id?: string;
  keyword: string;                     // Field 1: Kata kunci pencocokan teks deskripsi
  type: UploadType;                    // Field 2: Tipe transaksi (PEMASUKAN, PENGELUARAN, dll.)
  kategoriNeraca: NeracaKategori;      // Field 3: Pilar neraca utama (ASET, LIABILITAS, EKUITAS)
  kategoriTujuan: string;              // Field 4: Sub-kategori akun utama (cth: "Kas Berjalan")
  logikaPerhitungan: LogikaPerhitungan;// Field 5: Logika efek samping
  kategoriNeracaTerdampak: NeracaKategori | null; // Field 6: Pilar neraca kedua jika field 5 != TIDAK_BERPENGARUH
  kategoriTujuanTerdampak: string | null;         // Field 7: Sub-kategori akun kedua
  targetValue: string;                 // Kategori/lini bisnis transaksi (backward compatibility)
  priority: number;                    // Bobot prioritas pencocokan (angka lebih tinggi lebih diprioritaskan)
  isActive?: boolean;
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
 * Default fallback rule jika tidak ada rule yang cocok.
 * Sesuai docs/RENCANA-FASE1-ATURAN-KATEGORISASI.md Bagian 3.2:
 * - Efek Utama: kategoriNeraca = ASET, kategoriTujuan = "Kas Berjalan"
 * - Field targetValue: "Lain-lain / Belum Terkategori"
 * - Efek Sekunder: logikaPerhitungan = TIDAK_BERPENGARUH
 */
export function createFallbackRule(type: UploadType = "PENGELUARAN"): CategorizationRuleFull {
  return {
    id: "fallback",
    keyword: "",
    type,
    kategoriNeraca: "ASET",
    kategoriTujuan: "Kas Berjalan",
    logikaPerhitungan: "TIDAK_BERPENGARUH",
    kategoriNeracaTerdampak: null,
    kategoriTujuanTerdampak: null,
    targetValue: "Lain-lain / Belum Terkategori",
    priority: -1,
    isActive: true,
  };
}

/**
 * Pencocokan rule lengkap (7 field) berbasis keyword deskripsi.
 * Menggunakan algoritma persis sama dengan applyRules():
 * - Case-insensitive substring match
 * - Sort order: priority DESC, keyword.length DESC
 *
 * Mengembalikan objek rule utuh jika cocok, atau null jika tidak ada keyword yang cocok.
 * Pilihan mengembalikan null (alih-alih langsung fallback object) bertujuan agar pemanggil
 * (seperti upload batch handler) dapat membedakan secara eksplisit antara transaksi yang
 * berhasil ter-match dengan aturan kustom vs transaksi yang memerlukan penanganan fallback default.
 * Jika membutuhkan fallback rule, gunakan createFallbackRule(type) atau biarkan helper neraca
 * menerapkannya secara otomatis.
 */
export function matchRuleFull<T extends CategorizationRuleFull>(
  description: string,
  rulesOrType: T[] | UploadType,
  typeOrRules?: UploadType | T[]
): T | null {
  let rules: T[] = [];
  let filterType: UploadType | undefined;

  if (Array.isArray(rulesOrType)) {
    rules = rulesOrType;
    if (typeof typeOrRules === "string") {
      filterType = typeOrRules as UploadType;
    }
  } else if (typeof rulesOrType === "string") {
    filterType = rulesOrType as UploadType;
    if (Array.isArray(typeOrRules)) {
      rules = typeOrRules;
    }
  }

  if (!description || !rules || rules.length === 0) return null;
  const desc = description.toLowerCase();
  let candidateRules = rules;
  if (filterType) {
    candidateRules = candidateRules.filter((r) => r.type === filterType);
  }
  const matches = candidateRules.filter(
    (r) => r.keyword && desc.includes(r.keyword.toLowerCase())
  );
  if (matches.length === 0) return null;
  matches.sort(
    (a, b) =>
      b.priority - a.priority || b.keyword.length - a.keyword.length
  );
  return matches[0];
}

export const applyRulesFull = matchRuleFull;

/**
 * Ambil semua rules aktif dari DB, memuat semua kolom 7 field aturan neraca.
 * Signature tetap fetchActiveRules(type: UploadType) agar 100% backward-compatible.
 */
export async function fetchActiveRules(type: UploadType): Promise<CategorizationRule[]> {
  return prisma.categorizationRule.findMany({
    where: { type, isActive: true },
    orderBy: [{ priority: "desc" }, { keyword: "asc" }],
  });
}


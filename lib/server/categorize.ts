// Logika kategorisasi murni (tanpa I/O) - port dari lib/categorize.ts project lama.
import type { Logika, Posisi, RuleLengkap, TipeUpload } from "./types";

/**
 * Cari rule yang cocok pada teks. Case-insensitive substring. Bila >1 cocok:
 * prioritas tertinggi menang, lalu keyword terpanjang.
 */
export function matchRule<T extends Pick<RuleLengkap, "keyword" | "priority" | "type">>(
  text: string | null | undefined,
  rules: T[],
  type?: TipeUpload,
): T | null {
  if (!text || rules.length === 0) return null;
  const t = text.toLowerCase();
  const hits = rules.filter((r) => (!type || r.type === type) && r.keyword.trim() !== "" && t.includes(r.keyword.toLowerCase()));
  if (hits.length === 0) return null;
  hits.sort((a, b) => b.priority - a.priority || b.keyword.length - a.keyword.length);
  return hits[0];
}

/**
 * Posisi akun terdampak: akun bersaldo normal DEBIT bertambah di DEBIT, berkurang di KREDIT;
 * akun bersaldo normal KREDIT sebaliknya.
 */
export function posisiSekunder(saldoNormalTerdampak: Posisi, logika: Exclude<Logika, "TIDAK_BERPENGARUH">): Posisi {
  const menambah = logika === "MENAMBAH_KATEGORI_LAIN";
  if (saldoNormalTerdampak === "DEBIT") return menambah ? "DEBIT" : "KREDIT";
  return menambah ? "KREDIT" : "DEBIT";
}

/** Saldo akun menurut saldo normalnya: DEBIT -> D-K, KREDIT -> K-D. */
export function saldoMenurutNormal(saldoNormal: Posisi, debit: number, kredit: number): number {
  return saldoNormal === "DEBIT" ? debit - kredit : kredit - debit;
}

/**
 * Nilai tampil di neraca. Akun kontra (saldo normal berlawanan dengan pilarnya, mis. Akumulasi Penyusutan
 * di pilar ASET dengan saldo normal KREDIT) ditampilkan negatif sebagai pengurang pilar.
 */
export function saldoTampil(pilar: "ASET" | "LIABILITAS" | "EKUITAS", saldoNormal: Posisi, debit: number, kredit: number): number {
  const pilarNormal: Posisi = pilar === "ASET" ? "DEBIT" : "KREDIT";
  const s = saldoMenurutNormal(saldoNormal, debit, kredit);
  return saldoNormal === pilarNormal ? s : -s;
}

/** Isi kategori/lini bisnis kosong dari rule yang cocok. Mengembalikan nilai akhir + rule yang dipakai. */
export function kategorikan<T extends Pick<RuleLengkap, "keyword" | "priority" | "type" | "targetValue">>(
  nilaiAwal: string | null | undefined,
  teks: string | null | undefined,
  rules: T[],
  type: TipeUpload,
): { nilai: string; diterapkan: boolean; rule: T | null } {
  const rule = matchRule(teks, rules, type);
  if (nilaiAwal && nilaiAwal.trim() !== "") return { nilai: nilaiAwal.trim(), diterapkan: false, rule };
  if (rule) return { nilai: rule.targetValue, diterapkan: true, rule };
  return { nilai: "", diterapkan: false, rule: null };
}

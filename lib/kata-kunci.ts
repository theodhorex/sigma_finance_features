// Kata kunci = filter KEDUA sesudah Kamus Kategori: hanya dipakai bila kamus tidak memberi akun pasti,
// lalu nama transaksi (uraian) yang membantu menentukan akun.
import type { PetaPeran } from "@/lib/peran";

export type KataKunci = { kata: string; tindakan: "TIDAK_INPUT" | "AKUN"; akunKode: string | null; alasan: string; lini?: string };
export type InfoAkun = Map<string, { kelompok: string; normalBalance: string }>;

/** Kategori penampung (isinya bermacam-macam), jadi akunnya di kamus bukan akun pasti. */
export const kategoriUmum = (kategori: string | null | undefined) => /lain-lain|penyesuaian/i.test(kategori ?? "") || !(kategori ?? "").trim();

/** Akun kamus dianggap belum pasti bila kosong atau masih "Menunggu Klasifikasi". */
export const akunBelumPasti = (akun: string | null | undefined, P: PetaPeran, companyId?: string) =>
  !akun || akun === P.cari("TUNGGU_KELUAR", companyId) || akun === P.cari("TUNGGU_MASUK", companyId);

/** Arah dibaca dari akunnya: pendapatan = uang masuk, HPP/beban = uang keluar; retur (pendapatan bersaldo debit) dan lainnya = keduanya. */
const cocokArah = (akun: string | null, arah: "MASUK" | "KELUAR", info: InfoAkun) => {
  const a = akun ? info.get(akun) : undefined;
  if (!a) return true;
  if (a.kelompok === "PENDAPATAN" || a.kelompok === "PENDAPATAN_LAIN") return a.normalBalance === "DEBIT" || arah === "MASUK";
  return a.kelompok === "HPP" || a.kelompok === "BEBAN" ? arah === "KELUAR" : true;
};

/** Kata kunci yang cocok dengan uraian; kata terpanjang menang. */
export function cariKataKunci(daftar: KataKunci[], arah: "MASUK" | "KELUAR", uraian: string, info: InfoAkun): KataKunci | null {
  const u = uraian.trim().toLowerCase();
  let terbaik: KataKunci | null = null;
  for (const k of daftar) if (cocokArah(k.akunKode, arah, info) && k.kata && u.includes(k.kata) && (!terbaik || k.kata.length > terbaik.kata.length)) terbaik = k;
  return terbaik;
}

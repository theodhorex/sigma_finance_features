// Tipe string-literal yang kompatibel dengan enum Prisma (tanpa import runtime -> bisa dipakai di tes murni).
export type Posisi = "DEBIT" | "KREDIT";
export type Pilar = "ASET" | "LIABILITAS" | "EKUITAS";
export type TipeUpload = "PEMASUKAN" | "PENGELUARAN" | "ASET" | "PINDAH_AKUN" | "LIABILITAS";
export type Logika = "TIDAK_BERPENGARUH" | "MENAMBAH_KATEGORI_LAIN" | "MENGURANGI_KATEGORI_LAIN";
export type JenisEfek = "UTAMA" | "SEKUNDER";
export type SumberJurnal =
  | "PEMASUKAN" | "PENGELUARAN" | "TRANSFER" | "LIABILITAS" | "PENYUSUTAN" | "SALDO_AWAL" | "ADJUSTMENT";

export interface AkunRef {
  id: string;
  nama: string;
  kategoriNeraca: Pilar;
  saldoNormal: Posisi;
}

export interface RuleLengkap {
  id: string;
  keyword: string;
  type: TipeUpload;
  targetValue: string;
  priority: number;
  logika: Logika;
  tujuan: AkunRef;
  terdampak: AkunRef | null;
}

// File Aset sebagai ACUAN: pencocokan baris file dengan aset yang ada + rencana pembaruan data bukan uang.
// Murni (tanpa I/O); dipakai cabang ASET di siapkanUpload/simpanUpload (upload.ts).
import { isoDate } from "./dates";
import type { AsetRow } from "./parsers";

/** Aset yang sudah ada di database (kolom yang relevan untuk pencocokan/pembaruan). */
export interface AsetAda {
  id: string;
  namaAset: string;
  kode: string | null;
  noSeri: string | null;
  spesifikasi: string | null;
  lokasi: string | null;
  supplier: string | null;
  keterangan: string | null;
  imageUrl: string | null;
  hargaBeli: number;
  tahunPembelian: Date | null;
  umurEkonomisThn: number | null;
  nilaiResidu: number | null;
  /** Aset ini lahir dari file Pengeluaran (Aset.pengeluaranId terisi). */
  dariPengeluaran: boolean;
}

/** Pembaruan data bukan uang untuk satu aset yang cocok; `changes` ditulis ke AsetHistory. */
export interface PembaruanAset {
  id: string;
  data: Partial<Pick<AsetRow, "kode" | "noSeri" | "spesifikasi" | "lokasi" | "supplier" | "keterangan" | "imageUrl" | "umurEkonomisThn" | "nilaiResidu" | "tahunPembelian">>;
  changes: Record<string, { from: unknown; to: unknown }>;
}

export const normNama = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const tgl = (t: Date | null) => (t ? isoDate(t) : null);
const bulan = (t: Date | null) => (t ? isoDate(t).slice(0, 7) : null);
const sama2 = (a: number, b: number) => a.toFixed(2) === b.toFixed(2);

/**
 * Cocokkan baris file dengan aset yang ada, berurutan: (a) kode sama; (b) bila (a) tidak cocok:
 * nama (huruf kecil, spasi dirapikan) + tanggal pembelian sama. Bila file berkode, kandidat (b)
 * harus belum berkode (aset berkode lain adalah aset berbeda).
 */
export function cariAset(d: AsetRow, ada: AsetAda[]): AsetAda | null {
  if (d.kode !== null) {
    const persis = ada.find((a) => a.kode === d.kode);
    if (persis) return persis;
  }
  const nama = normNama(d.namaAset);
  return ada.find((a) => normNama(a.namaAset) === nama && tgl(a.tahunPembelian) === tgl(d.tahunPembelian) && (d.kode === null || a.kode === null)) ?? null;
}

/**
 * Kode file milik `lama` (cocok lewat kode), tetapi nama + tanggal baris itu justru cocok dengan aset
 * lain yang belum berkode: kode dipakai aset lain, bukan aset yang dimaksud baris.
 */
export function asetLainYangDimaksud(d: AsetRow, lama: AsetAda, ada: AsetAda[]): AsetAda | null {
  if (d.kode === null || lama.kode !== d.kode) return null;
  const nama = normNama(d.namaAset);
  return ada.find((a) => a.id !== lama.id && a.kode === null && normNama(a.namaAset) === nama && tgl(a.tahunPembelian) === tgl(d.tahunPembelian)) ?? null;
}

/** Aset hasil pengeluaran dengan nama + harga + bulan pembelian sama (dan bukan aset yang dicocokkan baris mana pun). */
export function cariMirip(d: AsetRow, ada: AsetAda[], terpakai: Set<string>): AsetAda | null {
  if (d.tahunPembelian === null) return null;
  const nama = normNama(d.namaAset);
  return ada.find((a) => a.dariPengeluaran && !terpakai.has(a.id) && normNama(a.namaAset) === nama
    && sama2(a.hargaBeli, d.hargaBeli) && bulan(a.tahunPembelian) === bulan(d.tahunPembelian)) ?? null;
}

export function hargaBeda(d: AsetRow, lama: AsetAda): boolean {
  return !sama2(d.hargaBeli, lama.hargaBeli);
}

const FIELD_TEKS = ["noSeri", "spesifikasi", "lokasi", "supplier", "keterangan", "imageUrl"] as const;

/**
 * Data bukan uang yang berbeda. Sel kosong di file tidak menghapus data di sistem;
 * `kode` dan `tahunPembelian` hanya diisi bila di sistem kosong. `hargaBeli` tidak pernah disentuh.
 */
export function rencanaPembaruan(d: AsetRow, lama: AsetAda): Pick<PembaruanAset, "data" | "changes"> {
  const data: PembaruanAset["data"] = {};
  const changes: PembaruanAset["changes"] = {};
  const set = <K extends keyof PembaruanAset["data"]>(k: K, dari: unknown, ke: AsetRow[K]) => {
    data[k] = ke;
    changes[k] = { from: dari, to: ke instanceof Date ? isoDate(ke) : ke };
  };
  if (d.kode !== null && lama.kode === null) set("kode", null, d.kode);
  if (d.tahunPembelian !== null && lama.tahunPembelian === null) set("tahunPembelian", null, d.tahunPembelian);
  for (const k of FIELD_TEKS) if (d[k] !== null && d[k] !== lama[k]) set(k, lama[k], d[k]);
  if (d.umurEkonomisThn !== null && d.umurEkonomisThn !== lama.umurEkonomisThn) set("umurEkonomisThn", lama.umurEkonomisThn, d.umurEkonomisThn);
  if (d.nilaiResidu !== null && (lama.nilaiResidu === null || !sama2(d.nilaiResidu, lama.nilaiResidu))) set("nilaiResidu", lama.nilaiResidu, d.nilaiResidu);
  return { data, changes };
}

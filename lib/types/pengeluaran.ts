export interface PengeluaranRow {
  id: string;
  tanggal: string; // ISO format: YYYY-MM-DD
  nama: string;
  noReferensi: string | null;
  kategori: string;
  sumberAkun: string;
  mataUang: string;
  project: string | null;
  nominal: number;
  nominalIdr: number;
  catatan: string | null;
}

export interface PengeluaranMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalNominal: number; // Dalam IDR
}

export interface PengeluaranOptions {
  kategori: string[];
  sumberAkun: string[];
  mataUang: string[];
}

export interface PengeluaranListResult {
  rows: PengeluaranRow[];
  meta: PengeluaranMeta;
  options: PengeluaranOptions;
}

export interface PengeluaranQueryParams {
  month?: number;
  year?: number;
  page?: number;
  limit?: number;
  q?: string;
  kategori?: string;
  sumberAkun?: string;
  mataUang?: string;
}

export interface SuggestPengeluaranParams {
  month?: number;
  year?: number;
  q: string;
  kategori?: string;
  sumberAkun?: string;
  mataUang?: string;
  limit?: number;
}

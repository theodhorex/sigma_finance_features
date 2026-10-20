export interface PindahAkunRow {
  id: string;
  tanggal: string; // ISO format: YYYY-MM-DD
  dariAkun: string;
  mataUangAsal: string;
  keAkun: string;
  mataUangTujuan: string;
  nominal: number;
  nominalIdr: number;
  nominalTujuan: number | null;
  nominalTujuanIdr: number | null;
  catatan: string | null;
}

export interface PindahAkunMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalNominal: number; // Dalam IDR
}

export interface PindahAkunOptions {
  dariAkun: string[];
  keAkun: string[];
}

export interface PindahAkunListResult {
  rows: PindahAkunRow[];
  meta: PindahAkunMeta;
  options: PindahAkunOptions;
}

export interface PindahAkunQueryParams {
  month?: number;
  year?: number;
  page?: number;
  limit?: number;
  q?: string;
  dariAkun?: string;
  keAkun?: string;
}

export interface SuggestPindahAkunParams {
  month?: number;
  year?: number;
  q: string;
  dariAkun?: string;
  keAkun?: string;
  limit?: number;
}

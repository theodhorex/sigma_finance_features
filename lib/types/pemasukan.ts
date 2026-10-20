import type { PemasukanStatus } from "@prisma/client";

export interface PemasukanRow {
  id: string;
  tanggal: string; // ISO format: YYYY-MM-DD
  keterangan: string;
  noReferensi: string | null;
  liniBisnis: string;
  akunTujuan: string;
  mataUang: string;
  project: string | null;
  total: number;
  diterima: number;
  sisa: number;
  status: PemasukanStatus;
  jumlahPembayaran: number;
  catatan: string | null;
  totalIdr: number;
  diterimaIdr: number;
  sisaIdr: number;
}

export interface PemasukanMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalInvoiced: number; // Dalam IDR
  totalDiterima: number; // Dalam IDR
  totalSisa: number;     // Dalam IDR
}

export interface PemasukanOptions {
  liniBisnis: string[];
  akunTujuan: string[];
  mataUang: string[];
}

export interface PemasukanListResult {
  rows: PemasukanRow[];
  meta: PemasukanMeta;
  options: PemasukanOptions;
}

export interface PemasukanQueryParams {
  month?: number;
  year?: number;
  page?: number;
  limit?: number;
  q?: string;
  liniBisnis?: string;
  akunTujuan?: string;
  mataUang?: string;
}

export interface SuggestKeteranganParams {
  month?: number;
  year?: number;
  q: string;
  liniBisnis?: string;
  akunTujuan?: string;
  mataUang?: string;
  limit?: number;
}

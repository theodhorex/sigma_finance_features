import type { LiabilitasStatus } from "@prisma/client";

export interface LiabilitasRow {
  id: string;
  tanggal: string; // ISO format: YYYY-MM-DD
  nama: string;
  kategori: string;
  pihakPemberi: string | null;
  noReferensi: string | null;
  jatuhTempo: string | null;
  nominal: number;
  terbayar: number;
  sisa: number;
  nominalIdr: number;
  terbayarIdr: number;
  sisaIdr: number;
  bungaPersen: number | null;
  mataUang: string;
  status: LiabilitasStatus;
  catatan: string | null;
}

export interface LiabilitasMeta {
  mode: "OUTSTANDING" | "ORIGINATION";
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalNominal: number;  // Dalam IDR
  totalTerbayar: number; // Dalam IDR
  totalSisa: number;     // Dalam IDR
  usdRate: number;
}

export interface LiabilitasOptions {
  kategori: string[];
  status: LiabilitasStatus[];
}

export interface LiabilitasListResult {
  rows: LiabilitasRow[];
  meta: LiabilitasMeta;
  options: LiabilitasOptions;
}

export interface LiabilitasQueryParams {
  mode?: "OUTSTANDING" | "ORIGINATION";
  month?: number;
  year?: number;
  page?: number;
  limit?: number;
  q?: string;
  kategori?: string;
  status?: string;
}

export interface SuggestLiabilitasParams {
  mode?: "OUTSTANDING" | "ORIGINATION";
  month?: number;
  year?: number;
  q: string;
  kategori?: string;
  status?: string;
  limit?: number;
}

export interface BayarLiabilitasInput {
  bayarNominal: number;
  tanggalBayar?: string;
  catatan?: string;
}

export interface BayarLiabilitasResult {
  id: string;
  nama: string;
  terbayar: number;
  sisa: number;
  status: LiabilitasStatus;
  catatan: string | null;
}

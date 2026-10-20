export type AssetStatus = "BELUM_LENGKAP" | "AKTIF" | "HABIS_MANFAAT" | "BELUM_MULAI";
export type AssetStatusFilter = "ALL" | "AKTIF" | "HABIS_MANFAAT" | "BELUM_LENGKAP";

export interface AsetRow {
  id: string;
  namaAset: string;
  kode: string | null;
  noSeri: string | null;
  spesifikasi: string | null;
  lokasi: string | null;
  supplier: string | null;
  hargaBeli: number;
  nilaiResidu: number | null;
  umurEkonomisThn: number | null;
  tahunPembelian: string | null;
  keterangan: string | null;
  imageUrl: string | null;
  depresiasiTahunan: number;
  depresiasiBulanan: number;
  bulanTerpakai: number;
  akumulasiDepresiasi: number;
  nilaiBuku: number;
  persenPenyusutan: number;
  status: AssetStatus;
  isComplete: boolean;
}

export interface AsetMetaCounts {
  total: number;
  aktif: number;
  habisManfaat: number;
  belumLengkap: number;
}

export interface AsetMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalNilaiBuku: number;
  totalHargaBeli: number;
  totalAkumulasiDepresiasi: number;
  counts: AsetMetaCounts;
}

export interface AsetListResult {
  data: AsetRow[];
  meta: AsetMeta;
}

export interface AsetQueryParams {
  year?: number;
  status?: string; // ALL | AKTIF | HABIS_MANFAAT | BELUM_LENGKAP
  q?: string;
  page?: number;
  limit?: number;
  suggest?: string;
}

export interface UpdateAsetInput {
  namaAset?: string;
  kode?: string | null;
  noSeri?: string | null;
  spesifikasi?: string | null;
  lokasi?: string | null;
  supplier?: string | null;
  hargaBeli?: number;
  tahunPembelian?: string | null;
  umurEkonomisThn?: number | null;
  nilaiResidu?: number | null;
  keterangan?: string | null;
  imageUrl?: string | null;
  catatanEdit?: string | null;
}

export interface AsetHistoryItem {
  id: string;
  asetId: string;
  action: string;
  changes: Record<string, { from: unknown; to: unknown }>;
  catatan: string | null;
  createdAt: string;
}

export interface KasBerjalanQueryParams {
  year?: number;
  month?: number; // 0-11
  type?: "ALL" | "MASUK" | "KELUAR" | "MUTASI";
  akun?: string;
  q?: string;
  page?: number;
  limit?: number;
  suggest?: string;
}

export interface KasBerjalanItem {
  id: string;
  sourceId: string;
  tanggal: string;
  deskripsi: string;
  kategori: string;
  akun: string;
  tipe: "MASUK" | "KELUAR" | "MUTASI";
  nominalMasuk: number;
  nominalKeluar: number;
  nominalMutasi: number;
  mataUang: string;
  nominalAsli: number;
  status: string;
  catatan: string | null;
  saldoBerjalan?: number;
}

export interface KasBerjalanMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalMasuk: number;
  totalKeluar: number;
  netKas: number;
  saldoAkhir: number;
  totalMutasi: number;
  countMasuk: number;
  countKeluar: number;
  countMutasi: number;
}

export interface KasBerjalanResult {
  data: KasBerjalanItem[];
  meta: KasBerjalanMeta;
  options: {
    accounts: string[];
    years: number[];
  };
}

export interface PostDepresiasiInput {
  year: number;
  month: number; // 0-11
}

export interface PostDepresiasiResult {
  success: boolean;
  year: number;
  month: number;
  jurnal: number;
  nominal: number;
  postedCount: number;
}

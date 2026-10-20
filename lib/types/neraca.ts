import type { NeracaKategori, PosisiMutasi, SumberJurnal, JenisEfek } from "@prisma/client";

export type PilarParam = "aset" | "liabilitas" | "ekuitas";

export interface KategoriItem {
  id: string;
  nama: string;
  slug: string;
  kategoriNeraca: NeracaKategori;
  saldoNormal: PosisiMutasi;
  urutan: number;
  isActive: boolean;
  isSistem: boolean;
  saldo: number;
}

export interface NeracaPilarResult {
  pilar: PilarParam;
  kategoriNeraca: NeracaKategori;
  label: string;
  period: {
    month: number;
    year: number;
    label: string;
  };
  items: KategoriItem[];
  total: number;
}

export interface TransaksiItem {
  id: string;
  grupId: string;
  tanggal: string; // YYYY-MM-DD
  deskripsi: string | null;
  nominal: number;
  posisi: PosisiMutasi;
  debit: number;
  kredit: number;
  sumber: SumberJurnal;
  jenisEfek: JenisEfek;
  sumberRef?: {
    pemasukanId?: string | null;
    pengeluaranId?: string | null;
    pindahAkunId?: string | null;
    liabilitasId?: string | null;
    asetId?: string | null;
    penyusutanId?: string | null;
  };
}

export interface TransaksiKategoriResult {
  kategori: {
    id: string;
    nama: string;
    slug: string;
    kategoriNeraca: NeracaKategori;
    saldoNormal: PosisiMutasi;
    urutan: number;
    isActive: boolean;
    isSistem: boolean;
  };
  period: {
    month?: number;
    year?: number;
    label?: string;
    isCumulative: boolean;
  };
  ringkasan: {
    totalDebit: number;
    totalKredit: number;
    saldoNormal: PosisiMutasi;
    saldo: number;
    saldoNeraca: number;
  };
  transaksi: TransaksiItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateKategoriInput {
  nama: string;
  kategoriNeraca: NeracaKategori;
  saldoNormal?: PosisiMutasi;
  urutan?: number;
  isActive?: boolean;
}

export interface UpdateKategoriInput {
  nama?: string;
  urutan?: number;
  isActive?: boolean;
}

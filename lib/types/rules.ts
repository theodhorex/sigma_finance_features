import type { UploadType as PrismaUploadType, NeracaKategori as PrismaNeracaKategori, LogikaPerhitungan as PrismaLogikaPerhitungan } from "@prisma/client";

export type TipeUploadRule = PrismaUploadType;
export type PilarNeraca = PrismaNeracaKategori;
export type LogikaRule = PrismaLogikaPerhitungan;

export interface KategoriTujuanRef {
  id: string;
  nama: string;
  kategoriNeraca: PilarNeraca;
  saldoNormal: "DEBIT" | "KREDIT";
  urutan?: number;
  isActive?: boolean;
}

export interface RuleDetail {
  id: string;
  keyword: string;
  type: TipeUploadRule;
  targetValue: string;
  kategoriTujuanId: string;
  kategoriTujuan: KategoriTujuanRef;
  logikaPerhitungan: LogikaRule;
  kategoriTujuanTerdampakId: string | null;
  kategoriTujuanTerdampak: KategoriTujuanRef | null;
  priority: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Bentuk ringkas kategori tujuan: hanya field yang dipakai antarmuka (nama, pilar, id). */
export interface KategoriTujuanRingkas {
  id: string;
  nama: string;
  kategoriNeraca: PilarNeraca;
}

/** Bentuk ringkas aturan: properti server-ke-klien yang dipakai UI (tanpa createdAt/updatedAt/kolom kategori tak terpakai),
 * agar muatan HTML dan payload RSC halaman /rules-kategori tidak membawa data yang tidak digunakan. */
export interface RuleDetailRingkas {
  id: string;
  keyword: string;
  type: TipeUploadRule;
  targetValue: string;
  kategoriTujuanId: string;
  kategoriTujuan: KategoriTujuanRingkas;
  logikaPerhitungan: LogikaRule;
  kategoriTujuanTerdampakId: string | null;
  kategoriTujuanTerdampak: KategoriTujuanRingkas | null;
  priority: number;
  isActive: boolean;
}

export interface RuleInputPayload {
  keyword: string;
  type: TipeUploadRule;
  targetValue?: string;
  kategoriTujuanId: string;
  logikaPerhitungan?: LogikaRule;
  kategoriTujuanTerdampakId?: string | null;
  priority?: number | string;
  isActive?: boolean;
}

export interface RuleValidationSuccess {
  ok: true;
  data: {
    keyword: string;
    type: TipeUploadRule;
    targetValue: string;
    kategoriTujuanId: string;
    logikaPerhitungan: LogikaRule;
    kategoriTujuanTerdampakId: string | null;
    priority: number;
    isActive: boolean;
  };
}

export type ValidatedRuleData = RuleValidationSuccess["data"];

export interface RuleValidationFailure {
  ok: false;
  error: string;
  status: 400;
}

export type RuleValidationResult = RuleValidationSuccess | RuleValidationFailure;

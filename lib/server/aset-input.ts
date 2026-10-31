import { AsetError } from "./penyusutan-otomatis";
import type { UpdateAsetInput } from "@/lib/types/aset";

const TEKS_NULLABLE = ["kode", "noSeri", "spesifikasi", "lokasi", "supplier", "keterangan", "imageUrl"] as const;
const MAKS_PANJANG_TEKS = 5000;

function galat(pesan: string): never {
  throw new AsetError(pesan, 400);
}

function teks(nama: string, nilai: unknown): string {
  if (typeof nilai !== "string") galat(`Field "${nama}" harus berupa teks.`);
  if (nilai.length > MAKS_PANJANG_TEKS) galat(`Field "${nama}" terlalu panjang (maksimum ${MAKS_PANJANG_TEKS} karakter).`);
  return nilai;
}

function angka(nama: string, nilai: unknown): number {
  const n = typeof nilai === "number" ? nilai : typeof nilai === "string" && nilai.trim() !== "" ? Number(nilai) : NaN;
  if (!Number.isFinite(n)) galat(`Field "${nama}" harus berupa angka valid.`);
  return n;
}

/** Ubah badan JSON PATCH aset menjadi UpdateAsetInput; tipe yang salah ditolak 400 (bukan diam-diam dikonversi). */
export function parseUpdateAsetBody(payload: Record<string, unknown>): UpdateAsetInput {
  const input: UpdateAsetInput = {};

  if (payload.namaAset !== undefined) input.namaAset = teks("namaAset", payload.namaAset);
  if (payload.hargaBeli !== undefined && payload.hargaBeli !== null) input.hargaBeli = angka("hargaBeli", payload.hargaBeli);
  if (payload.tahunPembelian !== undefined) input.tahunPembelian = payload.tahunPembelian === null ? null : teks("tahunPembelian", payload.tahunPembelian);
  for (const k of ["umurEkonomisThn", "nilaiResidu"] as const) {
    const v = payload[k];
    if (v === undefined) continue;
    input[k] = v === null || v === "" ? null : angka(k, v);
  }
  for (const k of TEKS_NULLABLE) {
    const v = payload[k];
    if (v === undefined) continue;
    input[k] = v === null ? null : teks(k, v);
  }
  if (payload.catatanEdit !== undefined && payload.catatanEdit !== null) input.catatanEdit = teks("catatanEdit", payload.catatanEdit);
  return input;
}

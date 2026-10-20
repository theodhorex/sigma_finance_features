import type { PosisiMutasi } from "@prisma/client";
import type { PilarParam } from "@/lib/types/neraca";

const VALID_PILARS: readonly PilarParam[] = ["aset", "liabilitas", "ekuitas"] as const;

export function isValidPilar(pilar: string): pilar is PilarParam {
  if (!pilar || typeof pilar !== "string") return false;
  return (VALID_PILARS as readonly string[]).includes(pilar.toLowerCase());
}

export interface CategoryFormData {
  nama: string;
  saldoNormal?: PosisiMutasi;
  urutan?: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: {
    nama?: string;
    saldoNormal?: string;
    urutan?: string;
  };
  data?: CategoryFormData;
}

export function validateCategoryForm(input: {
  nama?: unknown;
  saldoNormal?: unknown;
  urutan?: unknown;
}): ValidationResult {
  const errors: { nama?: string; saldoNormal?: string; urutan?: string } = {};

  // Validasi Nama
  const rawNama = typeof input.nama === "string" ? input.nama.trim() : "";
  if (!rawNama) {
    errors.nama = "Nama kategori tujuan wajib diisi.";
  } else if (rawNama.length < 2) {
    errors.nama = "Nama kategori tujuan minimal 2 karakter.";
  } else if (rawNama.length > 100) {
    errors.nama = "Nama kategori tujuan maksimal 100 karakter.";
  }

  // Validasi Saldo Normal (opsional, jika diisi harus DEBIT atau KREDIT)
  let saldoNormal: PosisiMutasi | undefined = undefined;
  if (input.saldoNormal !== undefined && input.saldoNormal !== null && input.saldoNormal !== "") {
    if (input.saldoNormal === "DEBIT" || input.saldoNormal === "KREDIT") {
      saldoNormal = input.saldoNormal as PosisiMutasi;
    } else {
      errors.saldoNormal = "Saldo normal harus bernilai DEBIT atau KREDIT.";
    }
  }

  // Validasi Urutan (opsional, jika diisi harus integer >= 0)
  let urutan: number | undefined = undefined;
  if (input.urutan !== undefined && input.urutan !== null && input.urutan !== "") {
    const num = Number(input.urutan);
    if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
      errors.urutan = "Urutan harus berupa bilangan bulat positif atau 0.";
    } else {
      urutan = num;
    }
  }

  const valid = Object.keys(errors).length === 0;

  return {
    valid,
    errors,
    data: valid
      ? {
          nama: rawNama,
          ...(saldoNormal ? { saldoNormal } : {}),
          ...(urutan !== undefined ? { urutan } : {}),
        }
      : undefined,
  };
}

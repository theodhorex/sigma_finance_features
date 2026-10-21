import { formatDate } from "@/lib/format";

export interface SaldoKasAwalData {
  nominal: number;
  cutoff: string | null;
}

export interface ValidateSaldoKasAwalResult {
  valid: boolean;
  error?: string;
  nominal?: number;
  cutoff?: string;
}

/**
 * Returns today's date formatted as YYYY-MM-DD.
 */
export function getTodayCutoffString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Validates the user input for Saldo Kas Awal.
 * Nominal 0 is accepted as a deletion/reset.
 */
export function validateSaldoKasAwalInput(input: {
  nominal: number | string;
  cutoff: string;
}): ValidateSaldoKasAwalResult {
  const rawNominal =
    typeof input.nominal === "string" ? Number(input.nominal.trim()) : input.nominal;

  if (typeof rawNominal !== "number" || Number.isNaN(rawNominal)) {
    return { valid: false, error: "Nominal harus berupa angka valid." };
  }

  if (rawNominal < 0) {
    return { valid: false, error: "Nominal tidak boleh negatif." };
  }

  const trimmedCutoff = (input.cutoff || "").trim();

  // If nominal is 0, cutoff can be empty and will fallback to today's date
  if (rawNominal === 0) {
    const finalCutoff = trimmedCutoff || getTodayCutoffString();
    return {
      valid: true,
      nominal: 0,
      cutoff: finalCutoff,
    };
  }

  // Nominal > 0 requires cutoff date
  if (!trimmedCutoff) {
    return { valid: false, error: "Tanggal cutoff wajib diisi." };
  }

  // Check YYYY-MM-DD format
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(trimmedCutoff)) {
    return {
      valid: false,
      error: "Format tanggal cutoff tidak valid (gunakan YYYY-MM-DD).",
    };
  }

  const parsedDate = new Date(`${trimmedCutoff}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime())) {
    return {
      valid: false,
      error: "Format tanggal cutoff tidak valid (gunakan YYYY-MM-DD).",
    };
  }

  return {
    valid: true,
    nominal: Math.round(rawNominal),
    cutoff: trimmedCutoff,
  };
}

/**
 * Formats cutoff date string (YYYY-MM-DD) into Indonesian localized text.
 */
export function formatCutoffDisplay(cutoff: string | null | undefined): string {
  if (!cutoff) return "—";
  const d = new Date(`${cutoff}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "—";
  return formatDate(d);
}

/**
 * Checks whether Saldo Kas Awal has not been set yet (empty).
 */
export function isSaldoKasAwalEmpty(
  data: SaldoKasAwalData | null | undefined
): boolean {
  if (!data) return true;
  return data.nominal === 0;
}

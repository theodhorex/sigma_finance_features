export interface ValidationResult {
  valid: boolean;
  error?: string;
  amount?: number;
}

/**
 * Validasi nominal pembayaran hutang di sisi klien:
 * - Harus berupa angka finite > 0
 * - Tidak boleh melebihi sisa hutang saat ini
 */
export function validatePaymentAmount(
  input: string | number,
  currentSisa: number
): ValidationResult {
  const num = typeof input === "number" ? input : parseFloat(String(input).trim());

  if (!Number.isFinite(num) || num <= 0) {
    return {
      valid: false,
      error: "Nominal pembayaran harus berupa angka positif lebih dari 0.",
    };
  }

  // Toleransi floating point
  if (num > currentSisa + 0.0001) {
    return {
      valid: false,
      error: `Nominal pembayaran melebihi sisa hutang (${currentSisa.toLocaleString("id-ID")}).`,
    };
  }

  return {
    valid: true,
    amount: num,
  };
}

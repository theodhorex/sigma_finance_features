export const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
] as const;

/** 428002037 -> "Rp 428.002.037"; negatif -> "-Rp 1.000". */
export function formatRupiah(value: number): string {
  const rounded = Math.round(value);
  const digits = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${rounded < 0 ? "-" : ""}Rp ${digits}`;
}

/** Angka ringkas untuk sumbu grafik: 15000000 -> "15.0jt". */
export function formatCompactJt(value: number): string {
  return `${(value / 1_000_000).toFixed(1)}jt`;
}

/** ISO -> "20 Okt 2026, 14.30" (WIB). */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

/** ISO atau Date -> "18 Okt 2026" (WIB). */
export function formatDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

/** Format angka USD: 3231.5 -> "USD 3,231.50" atau "USD 3,231". */
export function formatUsd(value: number): string {
  return `USD ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

/** Format nominal sesuai mata uang: IDR -> "Rp 1.000", USD -> "USD 1,000". */
export function formatCurrency(value: number, currency: string = "IDR"): string {
  if (currency.toUpperCase() === "USD") return formatUsd(value);
  return formatRupiah(value);
}


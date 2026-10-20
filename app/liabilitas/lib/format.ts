import { formatRupiah, formatUsd } from "@/lib/format";

/** Format angka berdasarkan mata uang */
export function formatAmountWithCurrency(amount: number, currency: string = "IDR"): string {
  if (currency.toUpperCase() === "USD") {
    return formatUsd(amount);
  }
  if (currency.toUpperCase() === "IDR") {
    return formatRupiah(amount);
  }
  return `${currency} ${new Intl.NumberFormat("id-ID").format(amount)}`;
}

/** Mengecek apakah liabilitas telah jatuh tempo dan belum lunas */
export function isOverdue(jatuhTempo: string | null, status: string): boolean {
  if (!jatuhTempo || status === "LUNAS") return false;
  const jtDate = new Date(jatuhTempo);
  if (isNaN(jtDate.getTime())) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return jtDate < today;
}

/** Mendapatkan tanggal hari ini format YYYY-MM-DD */
export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

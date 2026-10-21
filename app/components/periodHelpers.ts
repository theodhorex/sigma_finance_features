import { MONTH_NAMES } from "@/lib/format";

/** Bulan 1-12 dari parameter alamat; nilai tidak valid memakai `fallback`. */
export function normalizeMonth(raw: string | undefined, fallback: number): number {
  const n = Math.trunc(Number(raw));
  if (!raw || !Number.isFinite(n) || n === 0) return fallback;
  return Math.min(12, Math.max(1, n));
}

/** Tahun 4 digit dari parameter alamat; nilai tidak valid memakai `fallback`. */
export function normalizeYear(raw: string | undefined, fallback: number): number {
  const n = Math.trunc(Number(raw));
  return Number.isFinite(n) && n >= 1000 && n <= 9999 ? n : fallback;
}

/** Susun alamat `basePath?month=&year=` ditambah parameter lain (nilai kosong dilewati). */
export function buildPeriodHref(
  basePath: string,
  period: { month: number; year: number },
  extra: Record<string, string | undefined> = {}
): string {
  const sp = new URLSearchParams({ month: String(period.month), year: String(period.year) });
  for (const [key, value] of Object.entries(extra)) {
    if (value) sp.set(key, value);
  }
  return `${basePath}?${sp.toString()}`;
}

/** Teks periode untuk ditampilkan; bulan tanpa tahun dianggap semua periode (sesuai filter server). */
export function describePeriod(month: number | undefined, year: number | undefined): string {
  if (!year) return "Semua periode";
  if (month && month >= 1 && month <= 12) return `${MONTH_NAMES[month - 1]} ${year}`;
  return `Tahun ${year}`;
}

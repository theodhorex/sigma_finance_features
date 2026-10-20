// Utilitas tanggal. Semua kolom DATE diperlakukan sebagai tanggal kalender UTC (00:00Z),
// sehingga tidak ada pergeseran zona waktu antara aplikasi, Prisma, dan MySQL.

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** DATETIME lama (disimpan sbg instan UTC, hari kalender mengikuti WIB) -> DATE (UTC midnight). */
export function toJakartaDate(d: Date): Date {
  const shifted = new Date(d.getTime() + WIB_OFFSET_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}

/** Date -> "YYYY-MM-DD" (komponen UTC). */
export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** month 1-12. Mengembalikan [awal, awalBulanBerikut) sebagai string "YYYY-MM-DD". */
export function monthBounds(year: number, month: number): { start: string; end: string } {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { start: isoDate(start), end: isoDate(end) };
}

export function yearBounds(year: number): { start: string; end: string } {
  return { start: `${String(year).padStart(4, "0")}-01-01`, end: `${String(year + 1).padStart(4, "0")}-01-01` };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Akhir bulan (UTC midnight hari terakhir). month 1-12. */
export function endOfMonth(year: number, month: number): Date {
  return new Date(Date.UTC(year, month, 0));
}

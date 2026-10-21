/**
 * Helper fungsi UI untuk halaman daftar transaksi (pemasukan, pengeluaran, pindah-akun).
 */

export function getSingleParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export function buildListQueryString(
  params: Record<string, string | number | undefined | null>
): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      sp.set(key, String(value));
    }
  }
  return sp.toString();
}

export function buildTransactionListUrl(
  basePath: string,
  params: Record<string, string | number | undefined | null>
): string {
  const qs = buildListQueryString(params);
  return qs ? `${basePath}?${qs}` : basePath;
}

export function calculatePaginationWindow(
  page: number,
  totalPages: number,
  maxPages: number = 5
): number[] {
  if (totalPages <= 1) return [];
  const count = Math.min(maxPages, totalPages);
  const start = Math.max(1, Math.min(totalPages - count + 1, page - Math.floor(count / 2)));
  return Array.from({ length: count }, (_, i) => start + i);
}

import type { LiabilitasQueryParams } from "@/lib/types/liabilitas";

export type LiabilitasMode = "OUTSTANDING" | "ORIGINATION";

export interface LiabilitasFilterState {
  mode: LiabilitasMode;
  month: number;
  year: number;
  q: string;
  kategori: string;
  status: string;
}

/** Alamat tujuan saat filter berubah (halaman kembali ke awal, jadi tanpa parameter page). */
export function buildLiabilitasFilterUrl(
  basePath: string,
  state: LiabilitasFilterState,
  lockedKategori?: string
): string {
  const sp = new URLSearchParams();
  if (state.mode !== "OUTSTANDING") sp.set("mode", state.mode);
  sp.set("month", String(state.month));
  sp.set("year", String(state.year));
  // Pada halaman kategori terkunci, kategori ditentukan oleh alamat halaman.
  if (!lockedKategori && state.kategori) sp.set("kategori", state.kategori);
  if (state.status) sp.set("status", state.status);
  if (state.q.trim()) sp.set("q", state.q.trim());
  return `${basePath}?${sp.toString()}`;
}

/** Alamat halaman tertentu dengan seluruh filter aktif dipertahankan. */
export function buildLiabilitasPageUrl(
  basePath: string,
  params: LiabilitasQueryParams,
  targetPage: number
): string {
  const sp = new URLSearchParams();
  if (params.mode && params.mode !== "OUTSTANDING") sp.set("mode", params.mode);
  if (params.month) sp.set("month", String(params.month));
  if (params.year) sp.set("year", String(params.year));
  if (params.kategori) sp.set("kategori", params.kategori);
  if (params.status) sp.set("status", params.status);
  if (params.q) sp.set("q", params.q);
  sp.set("page", String(targetPage));
  return `${basePath}?${sp.toString()}`;
}

/** Alamat unduhan CSV dengan filter aktif. */
export function buildLiabilitasExportUrl(state: LiabilitasFilterState, lockedKategori?: string): string {
  const sp = new URLSearchParams({
    mode: state.mode,
    month: String(state.month),
    year: String(state.year),
  });
  const kategori = lockedKategori ?? state.kategori;
  if (kategori) sp.set("kategori", kategori);
  if (state.status) sp.set("status", state.status);
  if (state.q.trim()) sp.set("q", state.q.trim());
  return `/api/liabilitas/export?${sp.toString()}`;
}

/** Parameter tambahan untuk permintaan saran pencarian (/api/liabilitas?suggest=1&q=...). */
export function buildLiabilitasSuggestParams(
  state: LiabilitasFilterState,
  lockedKategori?: string
): Record<string, string | undefined> {
  return {
    mode: state.mode,
    month: String(state.month),
    year: String(state.year),
    kategori: lockedKategori || state.kategori || undefined,
    status: state.status || undefined,
  };
}

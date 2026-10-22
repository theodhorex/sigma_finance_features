import type { Entity } from "@/lib/types/dashboard";

export type ExportType = "laba-rugi" | "neraca";

/** Alamat unduhan CSV untuk GET /api/reports/export pada periode dan entitas terpilih. */
export function buildExportHref(type: ExportType, period: { month: number; year: number }, entity: Entity): string {
  const q = new URLSearchParams({
    type,
    format: "csv",
    month: String(period.month),
    year: String(period.year),
    entity,
  });
  return `/api/reports/export?${q.toString()}`;
}

/** Neraca seimbang bila Aset = Liabilitas + Ekuitas (toleransi 1 rupiah). */
export function balanceStatus(totalAssets: number, totalLiabilities: number, totalEquity: number) {
  const difference = Math.abs(totalAssets - (totalLiabilities + totalEquity));
  return { balanced: difference <= 1, difference };
}

/** Pemetaan tampilan label status upload berkas. */
export function formatUploadStatus(status: string): string {
  switch (status) {
    case "PROCESSED":
      return "Berhasil diproses";
    case "FAILED":
      return "Gagal";
    case "PENDING":
      return "Menunggu";
    default:
      return status;
  }
}


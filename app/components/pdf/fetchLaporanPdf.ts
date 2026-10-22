import type { LaporanPdfData } from "@/lib/types/laporan-pdf";

/**
 * Mengambil data Laporan Keuangan dari endpoint GET /api/reports/pdf.
 * Melempar Error dengan pesan ramah bila request gagal.
 */
export async function fetchLaporanPdf(month: number | null, year: number): Promise<LaporanPdfData> {
  // month null = satu tahun penuh
  const query = month === null ? `mode=tahun&year=${year}` : `month=${month}&year=${year}`;
  const res = await fetch(`/api/reports/pdf?${query}`);
  if (!res.ok) {
    let errorDetail = "";
    try {
      const data = await res.json();
      if (data && typeof data.error === "string") {
        errorDetail = data.error;
      }
    } catch {
      // bukan respons JSON
    }
    throw new Error(errorDetail || `Gagal mengambil data laporan (HTTP ${res.status}).`);
  }
  return res.json();
}

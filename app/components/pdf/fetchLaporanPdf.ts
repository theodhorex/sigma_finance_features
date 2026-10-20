import type { LaporanPdfData } from "@/lib/types/laporan-pdf";

/**
 * Mengambil data Laporan Keuangan dari endpoint GET /api/reports/pdf.
 * Melempar Error dengan pesan ramah bila request gagal.
 */
export async function fetchLaporanPdf(month: number, year: number): Promise<LaporanPdfData> {
  const res = await fetch(`/api/reports/pdf?month=${month}&year=${year}`);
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

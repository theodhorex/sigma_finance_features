"use client";

import { useState } from "react";
import { Download } from "./icons";
import { buildLaporanHtml } from "./pdf/buildLaporanHtml";
import { fetchLaporanPdf } from "./pdf/fetchLaporanPdf";

export interface PdfButtonProps {
  month: number;
  year: number;
  className?: string;
}

export function PdfButton({
  month,
  year,
  className = "btn btn-ghost",
}: PdfButtonProps) {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGenerate = async (e: React.MouseEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Buka jendela secara sinkron saat user gesture untuk mencegah pemblokiran popup browser
    const win = window.open("", "_blank");
    if (!win) {
      setErrorMessage(
        "Gagal membuka jendela cetak. Harap izinkan popup di browser Anda untuk melihat laporan PDF."
      );
      return;
    }

    try {
      win.document.title = "Memuat Laporan...";
      win.document.body.innerHTML = `
        <div style="font-family:'Segoe UI',Arial,sans-serif;padding:40px;text-align:center;color:#444;">
          <p style="font-size:14pt;font-weight:600;margin-bottom:8px;">Menyiapkan Dokumen Laporan...</p>
          <p style="font-size:10pt;color:#666;">Sedang mengambil data keuangan untuk periode yang dipilih.</p>
        </div>
      `;
    } catch {
      // Abaikan bila dokumen awal belum siap
    }

    setLoading(true);
    try {
      const data = await fetchLaporanPdf(month, year);
      const html = buildLaporanHtml(data);

      win.document.open();
      win.document.write(html);
      win.document.close();
    } catch (err) {
      win.close();
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses laporan PDF. Pastikan data sudah tersedia."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        title="Dokumen PDF: Portable Document Format"
        onClick={handleGenerate}
        disabled={loading}
        className={className}
      >
        {loading ? (
          <>
            <svg
              className="size-4 animate-spin shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              aria-hidden="true"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
            </svg>
            <span>Memproses...</span>
          </>
        ) : (
          <>
            <Download className="size-4 shrink-0" />
            <span>Buat PDF</span>
          </>
        )}
      </button>

      {errorMessage && (
        <div
          role="alert"
          className="absolute top-full right-0 z-20 mt-1.5 w-72 rounded-[var(--radius-ctl)] border border-bad/30 bg-surface p-2.5 text-xs text-bad shadow-lg"
        >
          <div className="flex items-start justify-between gap-2">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="font-bold text-muted hover:text-fg"
              aria-label="Tutup pesan kesalahan"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default PdfButton;

"use client";

import { useState } from "react";
import { MONTH_NAMES } from "@/lib/format";
import { Download } from "./icons";
import { buildLaporanHtml, formatGeneratedDate } from "./pdf/buildLaporanHtml";
import { fetchLaporanPdf } from "./pdf/fetchLaporanPdf";

const field = "field mt-1.5";

export default function PdfCard({ month, year }: { month: number; year: number }) {
  const [selectedMonth, setSelectedMonth] = useState(month);
  const [selectedYear, setSelectedYear] = useState(year);
  const [loading, setLoading] = useState(false);
  const [lastGeneratedAt, setLastGeneratedAt] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const years = Array.from({ length: 5 }, (_, i) => year - 3 + i);

  const handleGenerate = async (e: React.FormEvent) => {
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
      const data = await fetchLaporanPdf(selectedMonth, selectedYear);
      const html = buildLaporanHtml(data);

      win.document.open();
      win.document.write(html);
      win.document.close();

      setLastGeneratedAt(data.generatedAt || new Date().toISOString());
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
    <section aria-labelledby="pdf" className="card">
      <div className="card-head">
        <div>
          <h2 id="pdf" className="card-title">Generate Laporan PDF</h2>
          <p className="card-sub">Ekspor laporan Neraca + Laba Rugi siap cetak dalam format PDF</p>
          {lastGeneratedAt && (
            <p className="mt-1.5 text-xs text-muted">
              Terakhir digenerate:{" "}
              <span className="font-medium text-fg">{formatGeneratedDate(lastGeneratedAt)}</span>
            </p>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mx-5 mb-2 rounded-lg border border-bad/30 bg-bad/10 px-3.5 py-2 text-xs text-bad"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleGenerate} className="card-body flex flex-wrap items-end gap-4">
        <label className="min-w-36 flex-1 text-sm font-medium">
          Bulan
          <select
            name="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className={field}
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-28 flex-1 text-sm font-medium">
          Tahun
          <select
            name="year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className={field}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={loading}
          className="btn btn-primary max-sm:w-full"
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
              <span>Generate PDF</span>
            </>
          )}
        </button>
      </form>
    </section>
  );
}

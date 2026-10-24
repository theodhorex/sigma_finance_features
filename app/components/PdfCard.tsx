"use client";

import { useState } from "react";
import { Download } from "./icons";
import { INDONESIAN_MONTH_NAMES } from "./ui/MonthYearPicker";
import { SegmentedControl } from "./ui/SegmentedControl";
import { buildLaporanHtml } from "./pdf/buildLaporanHtml";
import { fetchLaporanPdf } from "./pdf/fetchLaporanPdf";
import { Select } from "@/app/components/ui/Select";

export interface PdfButtonProps {
  month: number;
  year: number;
  className?: string;
}

type PdfMode = "bulan" | "tahun";

export function PdfButton({
  month,
  year,
  className = "btn btn-ghost",
}: PdfButtonProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PdfMode>("bulan");
  const [pickedMonth, setPickedMonth] = useState(month);
  const [pickedYear, setPickedYear] = useState(year);
  const [loading, setLoading] = useState(false);

  const thisYear = new Date().getFullYear();
  const years = Array.from(new Set([...Array.from({ length: 6 }, (_, i) => thisYear - 4 + i), year, pickedYear])).sort(
    (a, b) => a - b
  );

  const toggleOpen = () => {
    if (!open) {
      // Selaraskan pilihan dengan periode yang sedang tampil di panel laporan
      setPickedMonth(month);
      setPickedYear(year);
    }
    setOpen(!open);
  };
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
      const data = await fetchLaporanPdf(mode === "tahun" ? null : pickedMonth, pickedYear);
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
        title="Ekspor laporan Neraca + Laba Rugi siap cetak dalam format PDF (Portable Document Format)"
        onClick={toggleOpen}
        aria-expanded={open}
        aria-haspopup="dialog"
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

      {open && (
        <div
          role="dialog"
          aria-label="Pilih periode laporan PDF"
          className="absolute top-full right-0 z-20 mt-1.5 w-72 space-y-3 rounded-[var(--radius-ctl)] border border-line bg-surface p-3 shadow-lg"
        >
          <SegmentedControl<PdfMode>
            accessibleLabel="Jenis periode laporan"
            items={[
              { value: "bulan", label: "Per Bulan" },
              { value: "tahun", label: "Satu Tahun Penuh" },
            ]}
            selectedItem={mode}
            onSelectionChange={setMode}
          />
          <div className="flex gap-2">
            {mode === "bulan" && (
              <Select
                aria-label="Pilih bulan"
                value={pickedMonth}
                onChange={(e) => setPickedMonth(Number(e.target.value))}
                className="field cursor-pointer text-xs font-medium"
              >
                {INDONESIAN_MONTH_NAMES.map((name, i) => (
                  <option key={name} value={i + 1}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
            <Select
              aria-label="Pilih tahun"
              value={pickedYear}
              onChange={(e) => setPickedYear(Number(e.target.value))}
              className="field cursor-pointer text-xs font-medium"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>
          <p className="text-xs text-muted">
            {mode === "bulan"
              ? `Laporan ${INDONESIAN_MONTH_NAMES[pickedMonth - 1]} ${pickedYear}.`
              : `Laporan Januari sampai Desember ${pickedYear}; neraca per 31 Desember.`}
          </p>
          <button
            type="button"
            onClick={(e) => {
              setOpen(false);
              void handleGenerate(e);
            }}
            className="btn btn-primary w-full justify-center"
          >
            <Download className="size-4 shrink-0" />
            <span>Cetak PDF</span>
          </button>
        </div>
      )}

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

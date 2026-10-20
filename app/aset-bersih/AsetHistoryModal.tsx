"use client";

import React, { useEffect, useRef, useState } from "react";
import type { AsetHistoryItem, AsetRow } from "@/lib/types/aset";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { HistoryIcon, SpinnerIcon, XCloseIcon } from "./AsetIcons";

interface AsetHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  aset: AsetRow | null;
}

const FIELD_LABELS: Record<string, string> = {
  namaAset: "Nama Aset",
  kode: "Kode Aset",
  spesifikasi: "Spesifikasi",
  lokasi: "Lokasi",
  supplier: "Supplier",
  hargaBeli: "Harga Beli",
  tahunPembelian: "Tanggal Pembelian",
  umurEkonomisThn: "Umur Ekonomis",
  nilaiResidu: "Nilai Residu",
  keterangan: "Keterangan",
  imageUrl: "URL Gambar",
};

function formatValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === "") return "— (kosong)";
  if (key === "hargaBeli" || key === "nilaiResidu") {
    return formatRupiah(Number(val));
  }
  if (key === "umurEkonomisThn") {
    return `${val} Tahun`;
  }
  if (key === "tahunPembelian") {
    return formatDate(String(val));
  }
  return String(val);
}

function AsetHistoryModalContent({
  aset,
  onClose,
}: {
  aset: AsetRow;
  onClose: () => void;
}) {
  const [history, setHistory] = useState<AsetHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousActiveElement.current = document.activeElement as HTMLElement | null;
    let ignore = false;

    fetch(`/api/aset/${aset.id}/history`)
      .then((res) => {
        if (!res.ok) throw new Error("Gagal memuat riwayat aset.");
        return res.json();
      })
      .then((data) => {
        if (!ignore) {
          setHistory(data.success ? data.data : []);
          setLoading(false);
          closeBtnRef.current?.focus();
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
          setLoading(false);
          closeBtnRef.current?.focus();
        }
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      ignore = true;
      document.removeEventListener("keydown", handleKeyDown);
      previousActiveElement.current?.focus();
    };
  }, [aset.id, onClose]);

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-modal-title"
        className="card w-full max-w-xl my-8 overflow-hidden shadow-2xl bg-surface border border-line"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-surface-2/40">
          <div className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-lg bg-info/15 text-info">
              <HistoryIcon className="size-4" />
            </div>
            <div>
              <h3 id="history-modal-title" className="text-sm font-semibold text-fg">
                Riwayat Perubahan Data Aset
              </h3>
              <p className="text-xs text-muted truncate max-w-sm">
                {aset.namaAset} {aset.kode ? `(${aset.kode})` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            ref={closeBtnRef}
            onClick={onClose}
            aria-label="Tutup modal"
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg transition-colors"
          >
            <XCloseIcon className="size-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted gap-2">
              <SpinnerIcon className="size-6 animate-spin text-info" />
              <span className="text-xs">Memuat jejak riwayat...</span>
            </div>
          ) : error ? (
            <div role="alert" className="p-4 rounded-lg bg-bad/10 text-bad border border-bad/20 text-xs">
              {error}
            </div>
          ) : history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted text-center">
              <HistoryIcon className="size-8 mb-2 opacity-40" />
              <p className="text-xs font-medium text-fg">Belum ada riwayat perubahan</p>
              <p className="text-[11px] text-muted mt-1 max-w-xs">
                Data aset ini masih sesuai dengan rekaman awal dan belum pernah dimodifikasi.
              </p>
            </div>
          ) : (
            <div className="relative border-l border-line ml-3 pl-5 space-y-6">
              {history.map((entry) => (
                <div key={entry.id} className="relative">
                  {/* Indicator Dot */}
                  <div className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-info border-2 border-surface" />

                  {/* Header Item */}
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-fg">Perubahan Data</span>
                    <span className="text-[11px] text-muted">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>

                  {/* Catatan / Alasan jika ada */}
                  {entry.catatan && (
                    <div className="p-2.5 bg-surface-2 rounded-lg text-xs text-muted mb-2.5 border border-line">
                      <span className="font-medium text-fg block mb-0.5">Catatan:</span>
                      <span>{entry.catatan}</span>
                    </div>
                  )}

                  {/* Rincian Field yang Diubah */}
                  <div className="space-y-1.5 bg-surface-2/40 p-3 rounded-xl border border-line">
                    {Object.entries(entry.changes).map(([key, change]) => (
                      <div
                        key={key}
                        className="text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-1 border-b border-line/40 last:border-0 last:pb-0"
                      >
                        <span className="text-muted font-medium">
                          {FIELD_LABELS[key] || key}:
                        </span>
                        <div className="flex items-center gap-1.5 font-mono">
                          <span className="text-bad bg-bad/10 px-1.5 py-0.5 rounded">
                            {formatValue(key, change.from)}
                          </span>
                          <span className="text-muted">→</span>
                          <span className="text-ok bg-ok/10 px-1.5 py-0.5 rounded font-medium">
                            {formatValue(key, change.to)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-line bg-surface-2/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost text-xs"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AsetHistoryModal({
  isOpen,
  onClose,
  aset,
}: AsetHistoryModalProps) {
  if (!isOpen || !aset) return null;

  return (
    <AsetHistoryModalContent
      key={aset.id}
      aset={aset}
      onClose={onClose}
    />
  );
}

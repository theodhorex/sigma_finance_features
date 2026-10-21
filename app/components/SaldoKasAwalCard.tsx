"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { formatRupiah } from "@/lib/format";
import {
  formatCutoffDisplay,
  getTodayCutoffString,
  isSaldoKasAwalEmpty,
  type SaldoKasAwalData,
  validateSaldoKasAwalInput,
} from "./saldoKasAwalHelpers";

function WalletIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
      <path d="M18 12a2 2 0 0 0 0 4h4v-4z" />
    </svg>
  );
}

function CalendarIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function PencilIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
    </svg>
  );
}

function CheckCircleIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function AlertCircleIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function SpinnerIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden="true"
      className={`animate-spin ${className}`}
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

function XCloseIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

interface SaldoKasAwalModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentData: SaldoKasAwalData | null;
  onSuccess: () => void;
}

function SaldoKasAwalModalContent({
  onClose,
  currentData,
  onSuccess,
}: {
  onClose: () => void;
  currentData: SaldoKasAwalData | null;
  onSuccess: () => void;
}) {
  const [nominal, setNominal] = useState<string>(() =>
    currentData ? String(currentData.nominal) : "0"
  );
  const [cutoff, setCutoff] = useState<string>(() =>
    currentData?.cutoff || getTodayCutoffString()
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialInputRef = useRef<HTMLInputElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousActiveElement.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      initialInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      previousActiveElement.current?.focus();
    };
  }, [submitting, onClose]);

  const numNominal = Number(nominal) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateSaldoKasAwalInput({ nominal, cutoff });
    if (!validation.valid) {
      setError(validation.error || "Data yang dimasukkan tidak valid.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nominal: validation.nominal,
          cutoff: validation.cutoff,
        }),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || "Gagal menyimpan saldo kas awal.");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan pada sistem."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-saldo-awal-title"
        className="card w-full max-w-lg my-8 overflow-hidden shadow-2xl bg-surface border border-line"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-surface-2/40">
          <div className="flex items-center gap-2">
            <WalletIcon className="size-4.5 text-info" />
            <h3
              id="modal-saldo-awal-title"
              className="text-base font-semibold text-fg"
            >
              Ubah Saldo Kas Awal
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup formulir"
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg transition-colors"
          >
            <XCloseIcon className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 p-3 bg-bad/15 border border-bad/30 rounded-[var(--radius-ctl)] text-bad text-xs"
            >
              <AlertCircleIcon className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="saldo-awal-nominal"
              className="block text-xs font-medium text-fg mb-1.5"
            >
              Nominal Saldo Awal (Rupiah) <span className="text-bad">*</span>
            </label>
            <input
              id="saldo-awal-nominal"
              ref={initialInputRef}
              type="number"
              min="0"
              required
              value={nominal}
              onChange={(e) => setNominal(e.target.value)}
              className="field font-mono"
              placeholder="Contoh: 10000000"
            />
            <p className="text-[11px] text-muted mt-1.5 flex items-center justify-between">
              <span>{formatRupiah(numNominal)}</span>
              <span className="text-warn font-medium">
                Nominal 0 berarti menghapus saldo kas awal.
              </span>
            </p>
          </div>

          <div>
            <label
              htmlFor="saldo-awal-cutoff"
              className="block text-xs font-medium text-fg mb-1.5"
            >
              Tanggal Cutoff <span className="text-bad">*</span>
            </label>
            <input
              id="saldo-awal-cutoff"
              type="date"
              required
              value={cutoff}
              onChange={(e) => setCutoff(e.target.value)}
              className="field text-xs py-1.5"
            />
            <p className="text-[11px] text-muted mt-1">
              Tanggal batas awal perhitungan saldo kas berjalan dimulai.
            </p>
          </div>

          <div className="p-3 bg-surface-2/60 border border-line rounded-[var(--radius-ctl)] text-xs text-muted leading-relaxed">
            Saldo kas awal dicatat sebagai Debit Kas Berjalan dan Kredit Modal Pemilik; menyimpan lagi akan mengganti nilai lama.
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn btn-ghost text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary text-xs"
            >
              {submitting ? (
                <>
                  <SpinnerIcon className="size-3.5" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                "Simpan Saldo Awal"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SaldoKasAwalModal({
  isOpen,
  onClose,
  currentData,
  onSuccess,
}: SaldoKasAwalModalProps) {
  if (!isOpen) return null;
  return (
    <SaldoKasAwalModalContent
      onClose={onClose}
      currentData={currentData}
      onSuccess={onSuccess}
    />
  );
}

export default function SaldoKasAwalCard() {
  const [data, setData] = useState<SaldoKasAwalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/saldo-awal/kas");
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(
          errData?.error || "Gagal memuat data saldo kas awal dari server."
        );
      }
      const json: SaldoKasAwalData = await res.json();
      setData({
        nominal: Number(json.nominal) || 0,
        cutoff: json.cutoff || null,
      });
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function init() {
      try {
        const res = await fetch("/api/saldo-awal/kas");
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(
            errData?.error || "Gagal memuat data saldo kas awal dari server."
          );
        }
        const json: SaldoKasAwalData = await res.json();
        if (!ignore) {
          setData({
            nominal: Number(json.nominal) || 0,
            cutoff: json.cutoff || null,
          });
          setError(null);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data."
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    init();
    return () => {
      ignore = true;
    };
  }, []);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    loadData();
  };

  const handleSuccess = async () => {
    setLoading(true);
    await loadData();
    setSuccessMessage("Saldo kas awal berhasil disimpan.");
  };

  const isEmpty = isSaldoKasAwalEmpty(data);

  return (
    <>
      <section
        aria-labelledby="saldo-kas-awal-heading"
        className="card overflow-hidden"
      >
        <div className="card-head">
          <div className="min-w-0">
            <h2
              id="saldo-kas-awal-heading"
              className="card-title flex items-center gap-2 text-fg"
            >
              <WalletIcon className="size-4.5 text-info shrink-0" />
              <span>Kas Berjalan (Saldo Awal)</span>
            </h2>
            <p className="card-sub text-xs text-muted truncate">
              Variabel saldo kas awal dan tanggal cutoff pada bagian aset
            </p>
          </div>
          {!loading && !error && (
            <button
              type="button"
              onClick={() => {
                setSuccessMessage(null);
                setIsModalOpen(true);
              }}
              className="btn btn-ghost text-xs"
              aria-haspopup="dialog"
            >
              <PencilIcon className="size-3.5" />
              <span>Ubah Saldo Awal</span>
            </button>
          )}
        </div>

        <div className="card-body space-y-3">
          {successMessage && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between p-3 bg-ok/10 border border-ok/30 rounded-[var(--radius-ctl)] text-ok text-xs"
            >
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="size-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setSuccessMessage(null)}
                className="text-ok hover:opacity-70 p-1"
                aria-label="Tutup pemberitahuan"
              >
                <XCloseIcon className="size-3.5" />
              </button>
            </div>
          )}

          {loading && (
            <div
              className="py-6 flex items-center justify-center gap-2 text-muted text-sm"
              aria-busy="true"
            >
              <SpinnerIcon className="size-4 text-info" />
              <span>Memuat saldo kas awal...</span>
            </div>
          )}

          {!loading && error && (
            <div
              role="alert"
              className="p-4 bg-bad/10 border border-bad/30 rounded-[var(--radius-ctl)] space-y-3"
            >
              <div className="flex items-center gap-2 text-bad text-xs font-medium">
                <AlertCircleIcon className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={handleRetry}
                className="btn btn-ghost text-xs"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {!loading && !error && (
            <>
              {isEmpty ? (
                <div className="py-2">
                  <p className="text-sm text-muted font-medium">
                    Belum ada saldo kas awal
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="text-xs text-muted block mb-1">
                      Saldo Kas Awal Saat Ini
                    </span>
                    <span className="text-xl sm:text-2xl font-bold text-fg tracking-tight">
                      {formatRupiah(data!.nominal)}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-muted block mb-1">
                      Tanggal Cutoff
                    </span>
                    <span className="text-sm font-semibold text-fg flex items-center gap-1.5 mt-1">
                      <CalendarIcon className="size-4 text-info shrink-0" />
                      <span>{formatCutoffDisplay(data!.cutoff)}</span>
                    </span>
                  </div>
                </div>
              )}

              <p className="text-xs text-muted pt-2 border-t border-line/60">
                Saldo kas awal dicatat sebagai Debit Kas Berjalan dan Kredit Modal Pemilik; menyimpan lagi akan mengganti nilai lama.
              </p>
            </>
          )}
        </div>
      </section>

      <SaldoKasAwalModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentData={data}
        onSuccess={handleSuccess}
      />
    </>
  );
}

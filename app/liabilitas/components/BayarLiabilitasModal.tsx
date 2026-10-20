"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatAmountWithCurrency, getTodayDateString } from "../lib/format";
import { validatePaymentAmount } from "../lib/validation";
import type { LiabilitasRow } from "@/lib/types/liabilitas";

interface BayarLiabilitasModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
  liabilitas: LiabilitasRow | null;
}

function CloseIcon({ className = "size-4" }: { className?: string }) {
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
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function AlertIcon({ className = "size-4" }: { className?: string }) {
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
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`animate-spin ${className}`}
    >
      <line x1="12" y1="2" x2="12" y2="6" />
      <line x1="12" y1="18" x2="12" y2="22" />
      <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
      <line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
      <line x1="2" y1="12" x2="6" y2="12" />
      <line x1="18" y1="12" x2="22" y2="12" />
      <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" />
      <line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
    </svg>
  );
}

function BayarFormDialog({
  liabilitas,
  onClose,
  onSuccess,
}: {
  liabilitas: LiabilitasRow;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const router = useRouter();
  const [bayarNominal, setBayarNominal] = useState<string>("");
  const [tanggalBayar, setTanggalBayar] = useState<string>(getTodayDateString());
  const [catatan, setCatatan] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const initialInputRef = useRef<HTMLInputElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      initialInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [loading, onClose]);

  const validation = validatePaymentAmount(bayarNominal, liabilitas.sisa);
  const numericBayar = validation.valid && validation.amount ? validation.amount : 0;
  const sisaSetelahBayar = Math.max(0, liabilitas.sisa - numericBayar);
  const isPelunasan = numericBayar >= liabilitas.sisa && numericBayar > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validation.valid || !validation.amount) {
      setServerError(validation.error || "Nominal pembayaran tidak valid.");
      return;
    }

    setLoading(true);
    setServerError(null);

    try {
      const res = await fetch(`/api/liabilitas/${liabilitas.id}/bayar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bayarNominal: validation.amount,
          tanggalBayar,
          catatan: catatan.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memproses pembayaran hutang.");
      }

      router.refresh();
      onSuccess(json.message || "Pembayaran hutang berhasil dicatat.");
      onClose();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Terjadi kesalahan saat memproses data.");
    } finally {
      setLoading(false);
    }
  }

  function handleSetRatio(ratio: number) {
    const calculated = ratio === 1 ? liabilitas.sisa : Math.round(liabilitas.sisa * ratio);
    setBayarNominal(String(calculated));
    setServerError(null);
  }

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bayar-modal-title"
        aria-describedby="bayar-modal-desc"
        className="card w-full max-w-lg shadow-2xl p-6 bg-surface border border-line"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between pb-4 border-b border-line">
          <div>
            <h3 id="bayar-modal-title" className="text-base font-semibold text-fg">
              Catat Pembayaran Liabilitas
            </h3>
            <p id="bayar-modal-desc" className="text-xs text-muted mt-0.5">
              Input mutasi angsuran cicilan atau pelunasan kewajiban
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Tutup dialog pembayaran"
            className="text-muted hover:text-fg p-1 rounded-md transition-colors cursor-pointer"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Error Message Alert */}
          {serverError && (
            <div
              role="alert"
              className="p-3 rounded-[var(--radius-ctl)] bg-bad/10 border border-bad/30 text-bad text-xs flex items-start gap-2.5"
            >
              <AlertIcon className="size-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Rincian Liabilitas */}
          <div className="rounded-[var(--radius-ctl)] bg-surface-2 border border-line p-3.5 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-fg text-sm">{liabilitas.nama}</p>
                <p className="text-muted mt-0.5">
                  {liabilitas.kategori}
                  {liabilitas.pihakPemberi ? ` • ${liabilitas.pihakPemberi}` : ""}
                </p>
              </div>
              <span className="badge bg-line text-fg">{liabilitas.mataUang}</span>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-line/60">
              <span className="text-muted">Sisa Hutang Saat Ini:</span>
              <span className="font-mono font-bold text-warn text-sm">
                {formatAmountWithCurrency(liabilitas.sisa, liabilitas.mataUang)}
              </span>
            </div>
          </div>

          {/* Input Nominal Pembayaran */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="bayar-nominal" className="text-xs font-medium text-fg">
                Nominal Pembayaran ({liabilitas.mataUang}) <span className="text-bad">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSetRatio(0.5)}
                  className="btn btn-ghost h-6 px-2 text-[11px] font-normal cursor-pointer"
                >
                  50%
                </button>
                <button
                  type="button"
                  onClick={() => handleSetRatio(1.0)}
                  className="btn btn-ghost h-6 px-2 text-[11px] text-warn border-warn/30 bg-warn/10 hover:bg-warn/20 font-medium cursor-pointer"
                >
                  Bayar Penuh (100%)
                </button>
              </div>
            </div>
            <input
              ref={initialInputRef}
              id="bayar-nominal"
              type="number"
              step="any"
              min="0.01"
              max={liabilitas.sisa}
              placeholder={`Masukkan nominal pembayaran (${liabilitas.mataUang})...`}
              value={bayarNominal}
              onChange={(e) => {
                setBayarNominal(e.target.value);
                setServerError(null);
              }}
              required
              className="field text-sm font-mono"
            />
            {!validation.valid && bayarNominal && (
              <p className="mt-1 text-xs text-bad">{validation.error}</p>
            )}
          </div>

          {/* Input Tanggal Pembayaran */}
          <div>
            <label htmlFor="tanggal-bayar" className="text-xs font-medium text-fg block mb-1.5">
              Tanggal Pembayaran <span className="text-bad">*</span>
            </label>
            <input
              id="tanggal-bayar"
              type="date"
              value={tanggalBayar}
              onChange={(e) => setTanggalBayar(e.target.value)}
              required
              className="field text-xs cursor-pointer"
            />
          </div>

          {/* Input Catatan (Opsional) */}
          <div>
            <label htmlFor="catatan-bayar" className="text-xs font-medium text-fg block mb-1.5">
              Catatan / Referensi Mutasi (Opsional)
            </label>
            <input
              id="catatan-bayar"
              type="text"
              placeholder="Contoh: Transfer cicilan termin ke-2 via BCA..."
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              maxLength={255}
              className="field text-xs"
            />
          </div>

          {/* Simulasi Live Sisa & Status */}
          {numericBayar > 0 && (
            <div className="rounded-[var(--radius-ctl)] bg-surface-2 border border-line p-3 space-y-1.5 text-xs">
              <div className="flex justify-between items-center text-muted">
                <span>Sisa setelah pembayaran:</span>
                <span className="font-mono font-bold text-fg">
                  {formatAmountWithCurrency(sisaSetelahBayar, liabilitas.mataUang)}
                </span>
              </div>
              <div className="flex justify-between items-center text-muted">
                <span>Status baru:</span>
                <span className={`badge ${isPelunasan ? "bg-ok/15 text-ok" : "bg-warn/15 text-warn"}`}>
                  {isPelunasan ? "LUNAS" : "SEBAGIAN"}
                </span>
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              ref={cancelBtnRef}
              type="button"
              onClick={onClose}
              disabled={loading}
              className="btn btn-ghost text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || !validation.valid}
              className="btn btn-primary text-xs cursor-pointer"
            >
              {loading ? (
                <>
                  <SpinnerIcon className="size-4" />
                  <span>Memproses...</span>
                </>
              ) : (
                <span>Simpan Pembayaran</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function BayarLiabilitasModal({
  isOpen,
  onClose,
  onSuccess,
  liabilitas,
}: BayarLiabilitasModalProps) {
  const previousActiveElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement | null;
    } else if (previousActiveElement.current) {
      previousActiveElement.current.focus();
    }
  }, [isOpen]);

  if (!isOpen || !liabilitas) return null;

  return (
    <BayarFormDialog
      key={liabilitas.id}
      liabilitas={liabilitas}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

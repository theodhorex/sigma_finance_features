"use client";

import React, { useEffect, useRef, useState } from "react";
import { MONTH_NAMES, formatRupiah } from "@/lib/format";
import type { PostDepresiasiResult } from "@/lib/types/aset";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  PostIcon,
  SpinnerIcon,
  XCloseIcon,
} from "./AsetIcons";
import { Select } from "@/app/components/ui/Select";

interface PostingPenyusutanDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function PostingPenyusutanContent({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-11
  const [isPosting, setIsPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PostDepresiasiResult | null>(null);

  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  const years = Array.from({ length: 6 }, (_, i) => now.getFullYear() - i);

  useEffect(() => {
    previousActiveElement.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPosting) {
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
  }, [isPosting, onClose]);

  const handlePost = async () => {
    setIsPosting(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/depresiasi/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, month }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal memposting penyusutan.");
      }

      setResult(data as PostDepresiasiResult);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan sistem.");
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPosting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="posting-dialog-title"
        className="card w-full max-w-md shadow-2xl bg-surface border border-line p-6"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-full bg-btn/15 text-btn shrink-0">
              <PostIcon className="size-5" />
            </div>
            <div>
              <h3 id="posting-dialog-title" className="text-base font-semibold text-fg">
                Posting Penyusutan Bulanan
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Posting beban penyusutan aset ke jurnal neraca
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPosting}
            aria-label="Tutup dialog"
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
          >
            <XCloseIcon className="size-4" />
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 flex items-center gap-2 p-3 bg-bad/15 border border-bad/30 rounded-lg text-bad text-xs">
            <AlertCircleIcon className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div role="status" className="mt-4 p-3 bg-ok/15 border border-ok/30 rounded-lg text-xs space-y-1">
            <div className="flex items-center gap-1.5 text-ok font-semibold">
              <CheckCircleIcon className="size-4" />
              <span>Penyusutan Berhasil Diposting!</span>
            </div>
            <p className="text-muted">
              Periode {MONTH_NAMES[result.month]} {result.year}: {result.postedCount} aset diproses, total {formatRupiah(result.nominal)} ({result.jurnal} jurnal).
            </p>
          </div>
        )}

        {!result && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="posting-month" className="block text-xs font-medium text-fg mb-1">
                  Bulan
                </label>
                <Select
                  id="posting-month"
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  disabled={isPosting}
                  className="field text-xs cursor-pointer"
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label htmlFor="posting-year" className="block text-xs font-medium text-fg mb-1">
                  Tahun
                </label>
                <Select
                  id="posting-year"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  disabled={isPosting}
                  className="field text-xs cursor-pointer"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="p-3 bg-surface-2 rounded-lg text-xs text-muted space-y-1 border border-line">
              <p className="font-semibold text-fg">Sifat Idempoten:</p>
              <p>
                Jika penyusutan untuk bulan {MONTH_NAMES[month]} {year} sudah pernah diposting, sistem akan menggantikan catatan periode tersebut tanpa menggandakan saldo neraca.
              </p>
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-line">
          <button
            type="button"
            ref={cancelBtnRef}
            onClick={onClose}
            disabled={isPosting}
            className="btn btn-ghost text-xs"
          >
            {result ? "Tutup" : "Batal"}
          </button>
          {!result && (
            <button
              type="button"
              onClick={handlePost}
              disabled={isPosting}
              className="btn btn-primary text-xs"
            >
              {isPosting ? (
                <>
                  <SpinnerIcon className="size-3.5" />
                  <span>Memposting...</span>
                </>
              ) : (
                "Konfirmasi &amp; Posting"
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PostingPenyusutanDialog({
  isOpen,
  onClose,
  onSuccess,
}: PostingPenyusutanDialogProps) {
  if (!isOpen) return null;

  return (
    <PostingPenyusutanContent
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

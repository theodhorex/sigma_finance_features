"use client";

import { useEffect, useRef, useState } from "react";
import type { KategoriItem } from "@/lib/types/neraca";
import { AlertCircleIcon, SpinnerIcon } from "./NeracaIcons";

interface ToggleStatusConfirmDialogProps {
  isOpen: boolean;
  category: KategoriItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

function ToggleStatusConfirmDialogContent({
  category,
  onClose,
  onSuccess,
}: {
  category: KategoriItem;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  const willDeactivate = category.isActive;

  useEffect(() => {
    previousActiveElement.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      if (previousActiveElement.current) {
        previousActiveElement.current.focus();
      }
    };
  }, [isSubmitting, onClose]);

  const handleConfirm = async () => {
    setErrorMsg("");
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/neraca/kategori/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !category.isActive }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || `Gagal mengubah status kategori (${res.status})`);
        return;
      }

      onSuccess();
      onClose();
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat menghubungi server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="toggle-dialog-title"
        aria-describedby="toggle-dialog-desc"
        className="card w-full max-w-md shadow-2xl p-6 bg-surface border border-line"
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex items-center justify-center size-10 rounded-full shrink-0 ${
              willDeactivate ? "bg-bad/15 text-bad" : "bg-ok/15 text-ok"
            }`}
          >
            <AlertCircleIcon className="size-5" />
          </div>
          <div className="space-y-1.5 flex-1">
            <h3 id="toggle-dialog-title" className="text-base font-semibold text-fg">
              {willDeactivate ? "Nonaktifkan Kategori Tujuan" : "Aktifkan Kembali Kategori"}
            </h3>
            <p id="toggle-dialog-desc" className="text-xs text-muted leading-relaxed">
              {willDeactivate ? (
                <>
                  Apakah Anda yakin ingin menonaktifkan kategori{" "}
                  <strong className="text-fg font-medium">“{category.nama}”</strong>?
                  Kategori nonaktif tidak akan muncul di opsi pencatatan mutasi baru, namun riwayat transaksi tetap tersimpan.
                </>
              ) : (
                <>
                  Aktifkan kembali kategori{" "}
                  <strong className="text-fg font-medium">“{category.nama}”</strong> agar dapat dipilih kembali dalam pencatatan transaksi.
                </>
              )}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 p-3 rounded-lg bg-bad/15 border border-bad/30 text-bad text-xs flex items-start gap-2"
          >
            <AlertCircleIcon className="size-4 shrink-0 mt-0.5" />
            <p className="flex-1">{errorMsg}</p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            ref={cancelBtnRef}
            onClick={onClose}
            disabled={isSubmitting}
            className="btn btn-ghost text-xs"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className={`btn text-xs font-semibold ${
              willDeactivate
                ? "bg-bad hover:bg-bad/90 text-white"
                : "bg-ok hover:bg-ok/90 text-white"
            }`}
          >
            {isSubmitting ? (
              <>
                <SpinnerIcon className="size-3.5" />
                <span>Memproses...</span>
              </>
            ) : (
              <span>{willDeactivate ? "Ya, Nonaktifkan" : "Ya, Aktifkan"}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ToggleStatusConfirmDialog({
  isOpen,
  category,
  onClose,
  onSuccess,
}: ToggleStatusConfirmDialogProps) {
  if (!isOpen || !category) return null;

  return (
    <ToggleStatusConfirmDialogContent
      key={category.id}
      category={category}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

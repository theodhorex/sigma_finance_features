"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, Spinner, Trash } from "./RuleIcons";
import type { RuleDetail } from "@/lib/types/rules";

interface DeleteConfirmDialogProps {
  rule: RuleDetail | null;
  isOpen: boolean;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteConfirmDialog({
  rule,
  isOpen,
  isDeleting,
  onConfirm,
  onCancel,
}: DeleteConfirmDialogProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement | null;
      // Focus cancel button by default for safety on destructive action
      const timer = setTimeout(() => {
        cancelBtnRef.current?.focus();
      }, 50);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape" && !isDeleting) {
          e.preventDefault();
          onCancel();
        }
      };

      document.addEventListener("keydown", handleKeyDown);
      return () => {
        clearTimeout(timer);
        document.removeEventListener("keydown", handleKeyDown);
      };
    } else if (previousActiveElement.current) {
      previousActiveElement.current.focus();
    }
  }, [isOpen, isDeleting, onCancel]);

  if (!isOpen || !rule) return null;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-desc"
        className="card w-full max-w-md shadow-2xl p-6 bg-surface border border-line"
      >
        <div className="flex items-start gap-4">
          <div className="flex items-center justify-center size-10 rounded-full bg-bad/15 text-bad shrink-0">
            <AlertCircle className="size-5" />
          </div>
          <div className="space-y-2 flex-1">
            <h3 id="delete-dialog-title" className="text-base font-semibold text-fg">
              Hapus Aturan Kategorisasi
            </h3>
            <p id="delete-dialog-desc" className="text-sm text-muted">
              Apakah Anda yakin ingin menghapus aturan untuk keyword{" "}
              <strong className="text-fg font-mono">“{rule.keyword}”</strong>? Tindakan ini tidak dapat dibatalkan.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            ref={cancelBtnRef}
            onClick={onCancel}
            disabled={isDeleting}
            className="btn btn-ghost"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="btn bg-bad hover:bg-bad/90 text-white font-medium"
          >
            {isDeleting ? (
              <>
                <Spinner className="size-4" />
                <span>Menghapus...</span>
              </>
            ) : (
              <>
                <Trash className="size-4" />
                <span>Hapus Aturan</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// Komponen dialog konfirmasi tindakan penting atau destruktif dengan pengelolaan status proses.
"use client";

import React, { useEffect, useRef } from "react";
import { ModalDialog } from "./ModalDialog";

export interface ConfirmationDialogProperties {
  isOpen: boolean;
  title: string;
  description: string | React.ReactNode;
  confirmButtonLabel: string;
  cancelButtonLabel?: string;
  isProcessing?: boolean;
  tone?: "danger" | "warning" | "positive";
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  isOpen,
  title,
  description,
  confirmButtonLabel,
  cancelButtonLabel = "Batal",
  isProcessing = false,
  tone = "danger",
  onConfirm,
  onCancel,
}: ConfirmationDialogProperties) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const titleId = "confirmation-dialog-title";
  const descId = "confirmation-dialog-description";

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        cancelBtnRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const toneConfig = {
    danger: {
      badgeClass: "bg-bad/15 text-bad",
      confirmBtnClass: "bg-bad hover:bg-bad/90 text-white font-medium",
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-5"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      ),
    },
    warning: {
      badgeClass: "bg-warn/15 text-warn",
      confirmBtnClass: "bg-warn hover:bg-warn/90 text-white font-medium",
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-5"
          aria-hidden="true"
        >
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      ),
    },
    positive: {
      badgeClass: "bg-ok/15 text-ok",
      confirmBtnClass: "bg-ok hover:bg-ok/90 text-white font-medium",
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-5"
          aria-hidden="true"
        >
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
    },
  }[tone];

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={() => {
        if (!isProcessing) {
          onCancel();
        }
      }}
      titleIdentifier={titleId}
      descriptionIdentifier={descId}
      maximumWidthClassName="max-w-md"
    >
      <div className="p-6">
        <div className="flex items-start gap-4">
          <div
            className={`flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-ctl)] ${toneConfig.badgeClass}`}
          >
            {toneConfig.icon}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <h3 id={titleId} className="text-base font-semibold text-fg">
              {title}
            </h3>
            <div id={descId} className="text-sm text-muted">
              {description}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            ref={cancelBtnRef}
            onClick={onCancel}
            disabled={isProcessing}
            className="btn btn-ghost"
          >
            {cancelButtonLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className={`btn ${toneConfig.confirmBtnClass}`}
          >
            {isProcessing ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="size-4 animate-spin shrink-0"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    strokeOpacity={0.25}
                    stroke="currentColor"
                  />
                  <path
                    d="M12 2a10 10 0 0 1 10 10"
                    strokeOpacity={0.75}
                    stroke="currentColor"
                  />
                </svg>
                <span>Memproses...</span>
              </>
            ) : (
              <span>{confirmButtonLabel}</span>
            )}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}

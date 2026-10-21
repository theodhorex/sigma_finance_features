// Komponen penampil keadaan kosong terstandarisasi untuk data yang belum tersedia.
"use client";

import React from "react";

export interface EmptyStateProperties {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionButton?: { label: string; onClick: () => void };
}

export function EmptyState({
  title,
  description,
  icon,
  actionButton,
}: EmptyStateProperties) {
  return (
    <div
      role="status"
      className="card-body flex flex-col items-center justify-center py-16 text-center text-muted"
    >
      {icon !== undefined ? (
        icon
      ) : (
        <div
          className="mb-3 flex size-12 items-center justify-center rounded-[var(--radius-ctl)] bg-surface-2 text-muted"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-6"
          >
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
        </div>
      )}
      <p className="text-base font-semibold text-fg">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-muted">{description}</p>
      )}
      {actionButton && (
        <div className="mt-4">
          <button
            type="button"
            onClick={actionButton.onClick}
            className="btn btn-ghost text-xs"
          >
            {actionButton.label}
          </button>
        </div>
      )}
    </div>
  );
}

// Komponen penampil keadaan galat terstandarisasi untuk penanganan kegagalan antarmuka.
"use client";

import React from "react";

export interface ErrorStateProperties {
  title: string;
  message: string;
  onRetry?: () => void;
  backLink?: { label: string; href: string };
}

export function ErrorState({
  title,
  message,
  onRetry,
  backLink,
}: ErrorStateProperties) {
  return (
    <div
      role="alert"
      className="card flex flex-col items-center justify-center p-8 my-6 text-center space-y-4"
    >
      <div
        className="flex size-12 items-center justify-center rounded-[var(--radius-ctl)] bg-bad/15 text-bad"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-6"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>

      <div>
        <h2 className="text-base font-semibold text-fg">{title}</h2>
        <p className="mt-1 max-w-md text-xs text-muted">{message}</p>
      </div>

      {(onRetry || backLink) && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="btn btn-primary text-xs"
            >
              Coba Lagi
            </button>
          )}
          {backLink && (
            <a href={backLink.href} className="btn btn-ghost text-xs">
              {backLink.label}
            </a>
          )}
        </div>
      )}
    </div>
  );
}

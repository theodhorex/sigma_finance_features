// Komponen navigasi paginasi tabel data dengan perhitungan jendela halaman terstandarisasi.

import React from "react";
import Link from "next/link";

export interface PaginationProperties {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemLabel?: string;
  accessibleLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
  createPageUrl: (targetPage: number) => string;
  className?: string;
}

export function calculatePaginationWindow(
  currentPage: number,
  totalPages: number,
  maxPages: number = 5
): number[] {
  if (totalPages <= 1) return [];
  const count = Math.min(maxPages, totalPages);
  const start = Math.max(1, Math.min(totalPages - count + 1, currentPage - Math.floor(count / 2)));
  return Array.from({ length: count }, (_, i) => start + i);
}

export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  itemLabel = "transaksi",
  accessibleLabel = "Paginasi tabel",
  previousLabel = "← Sebelumnya",
  nextLabel = "Berikutnya →",
  createPageUrl,
  className = "",
}: PaginationProperties) {
  if (totalPages <= 1) return null;

  const pages = calculatePaginationWindow(currentPage, totalPages, 5);

  return (
    <nav
      aria-label={accessibleLabel}
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 text-xs ${className}`}
    >
      <p className="text-muted">
        Halaman {currentPage} dari {totalPages} ({totalItems.toLocaleString("id-ID")} {itemLabel})
      </p>

      <div className="flex items-center gap-1.5">
        {currentPage > 1 ? (
          <Link
            href={createPageUrl(currentPage - 1)}
            aria-label="Halaman sebelumnya"
            className="btn btn-ghost h-8 px-2.5 text-xs text-muted hover:text-fg"
          >
            {previousLabel}
          </Link>
        ) : (
          <span
            className="btn btn-ghost h-8 cursor-not-allowed opacity-40 px-2.5 text-xs text-muted"
            aria-disabled="true"
          >
            {previousLabel}
          </span>
        )}

        {pages.map((p) => {
          const isCurrent = p === currentPage;
          return isCurrent ? (
            <span
              key={p}
              aria-current="page"
              className="inline-flex size-8 items-center justify-center rounded-[var(--radius-ctl)] bg-pill text-xs font-semibold text-pill-fg"
            >
              {p}
            </span>
          ) : (
            <Link
              key={p}
              href={createPageUrl(p)}
              aria-label={`Ke halaman ${p}`}
              className="btn btn-ghost size-8 p-0 text-xs text-muted hover:text-fg"
            >
              {p}
            </Link>
          );
        })}

        {currentPage < totalPages ? (
          <Link
            href={createPageUrl(currentPage + 1)}
            aria-label="Halaman berikutnya"
            className="btn btn-ghost h-8 px-2.5 text-xs text-muted hover:text-fg"
          >
            {nextLabel}
          </Link>
        ) : (
          <span
            className="btn btn-ghost h-8 cursor-not-allowed opacity-40 px-2.5 text-xs text-muted"
            aria-disabled="true"
          >
            {nextLabel}
          </span>
        )}
      </div>
    </nav>
  );
}

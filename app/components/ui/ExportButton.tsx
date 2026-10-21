// Komponen tombol unduhan berkas terstandarisasi untuk ekspor data keuangan.
import React from "react";

export interface ExportButtonProperties {
  downloadUrl: string;
  accessibleLabel: string;
  buttonLabel?: string;
  fileName?: string;
  className?: string;
}

export function ExportButton({
  downloadUrl,
  accessibleLabel,
  buttonLabel = "Ekspor CSV",
  fileName,
  className = "",
}: ExportButtonProperties) {
  const downloadAttribute = fileName !== undefined ? fileName : true;

  return (
    <a
      href={downloadUrl}
      download={downloadAttribute}
      aria-label={accessibleLabel}
      className={`btn btn-ghost text-xs ${className}`.trim()}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4 shrink-0"
        aria-hidden="true"
      >
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      <span>{buttonLabel}</span>
    </a>
  );
}

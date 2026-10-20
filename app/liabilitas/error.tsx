"use client";

import { useEffect } from "react";

export default function LiabilitasError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[LiabilitasPageError]", error);
  }, [error]);

  return (
    <div
      role="alert"
      className="card p-8 text-center flex flex-col items-center justify-center space-y-4 my-8"
    >
      <div className="size-12 rounded-full bg-bad/15 text-bad flex items-center justify-center">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-6"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div>
        <h2 className="text-base font-semibold text-fg">Gagal Memuat Data Liabilitas</h2>
        <p className="text-xs text-muted mt-1 max-w-md">
          Terjadi kendala saat mengambil data kewajiban dari server. Silakan coba muat ulang atau
          periksa koneksi data Anda.
        </p>
      </div>
      <button
        type="button"
        onClick={() => reset()}
        className="btn btn-primary text-xs cursor-pointer"
      >
        Coba Lagi
      </button>
    </div>
  );
}

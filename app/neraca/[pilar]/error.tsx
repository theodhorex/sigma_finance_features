"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircleIcon } from "../components/NeracaIcons";

export default function NeracaError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[NeracaPageError]", error);
  }, [error]);

  return (
    <div
      role="alert"
      className="card p-8 text-center flex flex-col items-center justify-center space-y-4 my-8"
    >
      <div className="size-12 rounded-full bg-bad/15 text-bad flex items-center justify-center">
        <AlertCircleIcon className="size-6" />
      </div>
      <div>
        <h2 className="text-base font-semibold text-fg">Gagal Memuat Halaman Neraca</h2>
        <p className="text-xs text-muted mt-1 max-w-md">
          Terjadi kendala saat memuat data kategori neraca dari server. Silakan coba muat ulang atau periksa filter periode.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="btn bg-accent hover:bg-accent/90 text-white text-xs cursor-pointer"
        >
          Coba Lagi
        </button>
        <Link href="/" className="btn btn-ghost text-xs">
          Kembali ke Dashboard
        </Link>
      </div>
    </div>
  );
}

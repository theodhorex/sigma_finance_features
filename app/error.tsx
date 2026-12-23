"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg p-8 text-center">
      <h1 className="text-xl font-semibold text-ink">Terjadi kesalahan</h1>
      <p className="mt-2 text-sm text-ink-soft">
        Halaman ini gagal dimuat. Coba muat ulang, atau hubungi pengelola
        bila masalah berlanjut.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
      >
        Coba lagi
      </button>
    </div>
  );
}

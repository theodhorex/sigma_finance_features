import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg p-8 text-center">
      <h1 className="text-xl font-semibold text-ink">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-sm text-ink-soft">Alamat yang kamu buka tidak tersedia.</p>
      <Link
        href="/"
        className="mt-4 inline-block rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
      >
        Kembali ke dashboard
      </Link>
    </div>
  );
}

import Link from "next/link";
import { ambilPengaturanLaporan } from "@/lib/pengaturan-laporan";

/** Singkatan nama perusahaan (dari Pengaturan › Identitas) sebagai merek di pojok kiri atas. */
export default async function Merek() {
  let nama = "";
  try { nama = (await ambilPengaturanLaporan()).namaPerusahaan; } catch { /* belum disiapkan */ }
  const singkat = nama.replace(/^(PT|CV|UD)\.?\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 3).map((k) => k[0].toUpperCase()).join("") || "PB";
  return (
    <Link href="/" title={nama || "Pembukuan"} className="inline-flex max-w-full items-center gap-2 rounded-lg">
      <span aria-hidden="true" className="grid h-9 min-w-9 shrink-0 place-items-center rounded-lg bg-brand-deep px-1.5 text-xs font-bold tracking-wide text-white">{singkat}</span>
      <span className="min-w-0">
        <span className="block text-sm font-bold leading-tight text-ink">Pembukuan</span>
        {nama && <span className="block max-w-32 truncate text-xs leading-tight text-ink-soft">{nama}</span>}
      </span>
    </Link>
  );
}

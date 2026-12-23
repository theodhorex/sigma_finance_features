"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import PilihCompany from "@/components/PilihCompany";
import { BULAN_PENCATATAN, NAMA_BULAN } from "@/lib/periode";

type Khusus = { nilai: string; label: string };

/**
 * Pemilih periode bergaya SIGMA, dipakai di semua halaman: [‹] [📅 dropdown Bulan] [dropdown Tahun] [›].
 * `bulan` = "2026-11" atau salah satu nilai `khusus` (mis. "semua", "tahun").
 * `khusus` = pilihan tambahan di atas daftar bulan (mis. "Semua bulan", "Tahunan").
 * `params` = parameter URL lain yang dipertahankan (mis. tab atau filter).
 */
export default function PilihBulan({ dasar, bulan, params = {}, khusus = [], bulanDaftar = BULAN_PENCATATAN, className = "mb-5", tanpaCompany = false }: {
  dasar: string; bulan: string; params?: Record<string, string>; khusus?: Khusus[]; bulanDaftar?: string[]; className?: string; tanpaCompany?: boolean;
}) {
  const router = useRouter();
  const cari = useSearchParams();
  const company = cari.get("company"); // pilihan company tetap terbawa saat pindah bulan
  const pergi = (b: string) => {
    const u = new URLSearchParams({ ...params, bulan: b, ...(company ? { company } : {}) });
    if (b === "tahun") u.set("tahun", tahun);
    router.push(`${dasar}?${u.toString()}`);
  };
  const tahunDaftar = [...new Set(bulanDaftar.map((b) => b.slice(0, 4)))];
  const nyata = bulanDaftar.includes(bulan);
  // Tampilan tanpa bulan tertentu (Tahunan, Semua bulan): pakai tahun di alamat, selain itu tahun berjalan.
  const diminta = cari.get("tahun") ?? String(new Date().getFullYear());
  const tahun = nyata ? bulan.slice(0, 4) : tahunDaftar.includes(diminta) ? diminta : tahunDaftar[0];
  const bulanDiTahun = bulanDaftar.filter((b) => b.startsWith(tahun));
  const i = bulanDaftar.indexOf(bulan);
  const gantiTahun = (t: string) => {
    if (bulan === "tahun") return router.push(`${dasar}?${new URLSearchParams({ ...params, bulan, tahun: t, ...(company ? { company } : {}) })}`);
    const sama = nyata ? bulanDaftar.find((b) => b === `${t}-${bulan.slice(5)}`) : undefined;
    pergi(sama ?? bulanDaftar.find((b) => b.startsWith(t)) ?? bulan);
  };
  const tombol = "grid min-h-10 w-8 shrink-0 place-items-center text-ink-soft hover:bg-canvas hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent sm:w-10";
  const pilih = "min-w-0 cursor-pointer bg-transparent py-2 text-sm font-semibold";
  return (
    <div className={`no-print flex min-w-0 max-w-full flex-wrap items-center gap-2 ${className}`}>
      <div className="flex max-w-full min-w-0 items-stretch rounded-lg border border-line bg-surface">
        <button type="button" className={tombol} disabled={i <= 0} onClick={() => pergi(bulanDaftar[i - 1])} aria-label="Bulan sebelumnya"><Ikon nama="kiri" className="h-4 w-4" /></button>
        <label className="flex min-w-0 items-center gap-2 border-l border-line px-2 sm:px-3">
          <Ikon nama="kalender" className="hidden h-4 w-4 shrink-0 text-brand sm:block" />
          <select className={pilih} value={bulan} onChange={(e) => pergi(e.target.value)} aria-label="Pilih bulan">
            {khusus.map((k) => <option key={k.nilai} value={k.nilai}>{k.label}</option>)}
            {bulanDiTahun.map((b) => <option key={b} value={b}>{NAMA_BULAN[Number(b.slice(5))]}</option>)}
          </select>
        </label>
        <label className="flex shrink-0 items-center border-l border-line px-2 sm:px-3">
          <select className={pilih} value={tahun} onChange={(e) => gantiTahun(e.target.value)} aria-label="Pilih tahun">
            {tahunDaftar.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <button type="button" className={`${tombol} border-l border-line`} disabled={i < 0 || i >= bulanDaftar.length - 1} onClick={() => pergi(bulanDaftar[i + 1])} aria-label="Bulan berikutnya"><Ikon nama="chevron" className="h-4 w-4" /></button>
      </div>
      {!tanpaCompany && <PilihCompany />}
    </div>
  );
}

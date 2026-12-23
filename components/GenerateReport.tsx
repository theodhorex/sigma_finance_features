"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Ikon from "@/components/ui/Ikon";
import { useLini } from "@/components/LiniContext";

type Jenis = "LAPORAN_KEUANGAN" | "BUKU_BESAR" | "LABA_RUGI_LINI" | "TAHUNAN";
type Format = "xlsx" | "csv" | "pdf" | "json";

const JENIS: { id: Jenis; label: string }[] = [
  { id: "LAPORAN_KEUANGAN", label: "Laporan Keuangan" },
  { id: "BUKU_BESAR", label: "Buku Besar" },
  { id: "LABA_RUGI_LINI", label: "Laba Rugi per Lini" },
];
const FORMAT: Format[] = ["xlsx", "csv", "pdf", "json"];

/**
 * Tombol "Generate Report" dengan pop over: pilih laporan (Laporan Keuangan / Buku Besar) lalu format (xlsx / csv / pdf / json).
 * Hasil TIDAK diunduh otomatis, tetapi disimpan di Report Archive.
 */
export default function GenerateReport({ bulan, label, company, tahun }: { bulan: string | null; label: string; company: string; tahun?: number }) {
  const { daftar } = useLini();
  const tahunan = !bulan && !!tahun;
  const pilihanJenis = tahunan ? [{ id: "TAHUNAN" as Jenis, label: "Laporan Tahunan" }] : JENIS.filter((j) => j.id !== "LABA_RUGI_LINI" || (company === "all" && daftar.length > 1));
  const [buka, setBuka] = useState(false);
  const [pilihJenis, setJenis] = useState<Jenis>("LAPORAN_KEUANGAN");
  const jenis = pilihanJenis.some((j) => j.id === pilihJenis) ? pilihJenis : pilihanJenis[0].id;
  const [format, setFormat] = useState<Format>("pdf");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<string | null>(null);
  const wadah = useRef<HTMLDivElement>(null);

  // Pop over menutup bila klik di luar atau tekan Esc (tidak menutup saat sedang membuat berkas).
  useEffect(() => {
    if (!buka) return;
    const luar = (e: MouseEvent) => { if (!sibuk && wadah.current && !wadah.current.contains(e.target as Node)) setBuka(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !sibuk) setBuka(false); };
    document.addEventListener("mousedown", luar);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", luar); document.removeEventListener("keydown", esc); };
  }, [buka, sibuk]);

  async function generate() {
    setSibuk(true); setGalat(null); setHasil(null);
    try {
      const res = await fetch("/api/laporan/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jenis, format, bulan: tahunan ? String(tahun) : bulan, company }) });
      const j = (await res.json().catch(() => ({}))) as { error?: string; nama?: string };
      if (!res.ok || !j.nama) setGalat(j.error ?? "Gagal membuat laporan.");
      else setHasil(j.nama);
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }

  const pil = (aktif: boolean) => `rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${aktif ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface hover:border-brand"}`;
  return (
    <div ref={wadah} className="relative inline-block">
      <button
        type="button"
        disabled={!bulan && !tahun}
        aria-expanded={buka}
        aria-haspopup="dialog"
        onClick={() => { setBuka((b) => !b); setHasil(null); setGalat(null); }}
        title={`Generate report ${label}`}
        className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Ikon nama="laporan" className="h-4 w-4" /> Generate Report
      </button>
      {buka && (
        <div role="dialog" aria-label="Generate Report" className="absolute bottom-full left-0 z-30 mb-2 w-[320px] rounded-xl border border-line bg-surface p-4 shadow-card">
          <div className="mb-3 text-xs font-semibold text-ink-soft">{label}</div>
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-ink-soft">Laporan</div>
              <div className="flex flex-wrap gap-2">
                {pilihanJenis.map((j) => <button key={j.id} type="button" aria-pressed={jenis === j.id} className={pil(jenis === j.id)} onClick={() => setJenis(j.id)}>{j.label}</button>)}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-ink-soft">Format</div>
              <div className="flex flex-wrap gap-2">
                {FORMAT.map((f) => <button key={f} type="button" aria-pressed={format === f} className={`${pil(format === f)} uppercase`} onClick={() => setFormat(f)}>{f}</button>)}
              </div>
            </div>
            {galat && <div role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-xs font-semibold text-red-800">{galat}</div>}
            {hasil && (
              <div role="status" className="rounded-lg bg-good-soft px-3 py-2 text-xs text-emerald-800">
                <b>{hasil}</b> tersimpan di <Link className="font-semibold underline" href="/arsip">Report Archive</Link>.
              </div>
            )}
            <button type="button" disabled={sibuk} onClick={() => void generate()} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
              {sibuk ? "Membuat…" : "Generate"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

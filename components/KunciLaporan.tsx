"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";

/** Status kunci satu bulan + tombol Simpan laporan (kunci) / Buka kunci. Belum dikunci = tampil peringatan. */
export default function KunciLaporan({ bulan, label, terkunci, dikunciPada, company }: { bulan: string; label: string; terkunci: boolean; dikunciPada: string | null; company: string }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function panggil(url: string, body: object): Promise<boolean> {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) { setGalat(j.error ?? "Gagal."); return false; }
    return true;
  }
  async function kunci() {
    if (!confirm(`Simpan laporan ${label}?\n\nJurnal bulan ini dihitung ulang dari data terbaru, lalu dibekukan. Setelah dikunci, impor, faktur, review, dan pengaturan tidak mengubah bulan ini lagi (kecuali kunci dibuka).`)) return;
    setSibuk(true); setGalat(null);
    try {
      if (await panggil("/api/periode/hitung", { bulan }) && await panggil("/api/periode/kunci", { bulan, aksi: "kunci", company })) router.refresh();
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }
  async function buka() {
    if (!confirm(`Buka kunci ${label}? Jurnal bulan ini bisa dihitung ulang lagi.`)) return;
    setSibuk(true); setGalat(null);
    try { if (await panggil("/api/periode/kunci", { bulan, aksi: "buka", company })) router.refresh(); } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }

  const tgl = dikunciPada ? new Date(dikunciPada).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : null;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-4 rounded-xl px-5 py-4 ${terkunci ? "bg-good-soft" : "bg-amber-50 ring-1 ring-amber-200"}`}>
      <div className="flex min-w-0 items-start gap-3">
        <Ikon nama={terkunci ? "gembok" : "peringatan"} className={`mt-0.5 h-5 w-5 shrink-0 ${terkunci ? "text-emerald-700" : "text-amber-600"}`} />
        <div>
          <div className={`text-sm font-bold ${terkunci ? "text-emerald-800" : "text-amber-800"}`}>
            {terkunci ? `Laporan ${label} sudah dikunci${tgl ? ` pada ${tgl}` : ""}` : `Laporan ${label} belum dikunci`}
          </div>
          <div className="mt-0.5 text-xs text-ink-soft">
            {terkunci ? "Jurnal bulan ini dibekukan; angka di atas tidak berubah." : "Angka masih bisa berubah bila ada impor, faktur, atau pengaturan baru. Kunci setelah semua pemeriksaan OK."}
          </div>
          {galat && <div role="alert" className="mt-1 text-xs font-semibold text-red-700">{galat}</div>}
        </div>
      </div>
      {terkunci ? (
        <button className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-brand disabled:opacity-50" disabled={sibuk} onClick={() => void buka()}>Buka kunci</button>
      ) : (
        <button className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50" disabled={sibuk} onClick={() => void kunci()}>
          <Ikon nama="gembok" className="h-4 w-4" /> {sibuk ? "Menyimpan…" : "Simpan laporan (kunci)"}
        </button>
      )}
    </div>
  );
}

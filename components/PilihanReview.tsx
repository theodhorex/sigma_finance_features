"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Akun = { kode: string; nama: string };

const PILIHAN = [{ nilai: "", label: "Ikut mesin" }, { nilai: "INPUT", label: "Input" }, { nilai: "TIDAK_INPUT", label: "Tidak input" }] as const;

const NAMA_KEPUTUSAN: Record<string, string> = { INPUT: "Input", TIDAK_INPUT: "Tidak input", REVIEW: "Perlu review (mesin ragu)" };

/** Formulir keputusan satu transaksi: keputusan, akun, dan alasan (wajib, jadi jejak audit). */
export default function PilihanReview({ id, arah, akun, keputusanManual, akunManual, alasanManual, saranMesin, alasanMesin, onSelesai }: {
  id: string; arah: "MASUK" | "KELUAR"; akun: Akun[]; keputusanManual: string | null; akunManual: string | null; alasanManual: string | null; saranMesin?: string | null; alasanMesin?: string; onSelesai?: () => void;
}) {
  const router = useRouter();
  const [keputusan, setKeputusan] = useState(keputusanManual ?? "");
  const [akunPilih, setAkunPilih] = useState(akunManual ?? "");
  const [alasan, setAlasan] = useState(alasanManual ?? "");
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);

  async function simpan(batal = false) {
    setSibuk(true); setPesan(null);
    try {
      const res = await fetch(`/api/transaksi/${id}/pilihan`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(batal ? {} : { keputusan: keputusan || null, akun: akunPilih || null, alasan }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) { router.refresh(); onSelesai?.(); } else setPesan({ ok: false, teks: j.error ?? "Gagal menyimpan." });
    } catch { setPesan({ ok: false, teks: "Server tidak dapat dihubungi." }); }
    setSibuk(false);
  }

  const kolom = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";
  const label = "mb-1.5 block text-xs font-semibold text-ink-soft";
  return (
    <div className="space-y-4">
      <div>
        <span className={label}>Keputusan</span>
        <div className="grid grid-cols-3 gap-1.5">
          {PILIHAN.map((x) => (
            <button key={x.nilai} type="button" aria-pressed={keputusan === x.nilai} onClick={() => setKeputusan(x.nilai)}
              className={`rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${keputusan === x.nilai ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface hover:border-brand"}`}>{x.label}</button>
          ))}
        </div>
        {saranMesin && (
          <p className="mt-2 text-xs text-ink-soft">
            Jika ikut mesin: <b className="text-ink">{NAMA_KEPUTUSAN[saranMesin] ?? saranMesin}</b>
            {alasanMesin && !keputusanManual ? <> · {alasanMesin}</> : null}
          </p>
        )}
      </div>
      <label className="block">
        <span className={label}>{arah === "KELUAR" ? "Akun debit" : "Akun kredit"}</span>
        <select className={kolom} value={akunPilih} onChange={(e) => setAkunPilih(e.target.value)}>
          <option value="">Otomatis dari kamus</option>
          {akun.map((a) => <option key={a.kode} value={a.kode}>{a.kode} · {a.nama}</option>)}
        </select>
      </label>
      <label className="block">
        <span className={label}>Alasan <span className="font-normal">(wajib, tersimpan sebagai jejak audit)</span></span>
        <textarea className={`${kolom} min-h-[68px] resize-y`} value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Mengapa dipilih seperti ini?" />
      </label>
      {pesan && <div role="alert" className={`rounded-lg px-3 py-2 text-xs font-semibold ${pesan.ok ? "bg-good-soft text-emerald-800" : "bg-bad-soft text-red-800"}`}>{pesan.teks}</div>}
      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-xs text-ink-soft">{sibuk ? "Menyimpan dan menghitung ulang bulan ini, sekitar 5–10 detik…" : ""}</span>
        <div className="flex gap-2">
          {(keputusanManual || akunManual) && <TombolBatal judul="Batalkan pilihan" disabled={sibuk} onClick={() => void simpan(true)} />}
          <TombolSimpan disabled={sibuk} onClick={() => void simpan()} />
        </div>
      </div>
    </div>
  );
}

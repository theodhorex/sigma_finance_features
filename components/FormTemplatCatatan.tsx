"use client";

// Templat narasi Catatan atas Laporan Keuangan satu lini: berlaku untuk semua bulan yang tidak diubah sendiri.
import { useState } from "react";
import { useRouter } from "next/navigation";

export type BagianTemplat = { kunci: string; label: string; bawaan: string; isi: string };

export default function FormTemplatCatatan({ company, bagian }: { company: string; bagian: BagianTemplat[] }) {
  const router = useRouter();
  const [isi, setIsi] = useState<Record<string, string>>(() => Object.fromEntries(bagian.map((b) => [b.kunci, b.isi])));
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const berubah = bagian.filter((b) => isi[b.kunci].trim() !== b.isi.trim());

  async function simpan() {
    setSibuk(true); setPesan(null);
    try {
      for (const b of berubah) {
        const t = isi[b.kunci].trim();
        // Kosong = kembali ke teks bawaan sistem.
        const res = t
          ? await fetch("/api/catatan/teks", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bulan: "*", company, kunci: b.kunci, teks: t }) })
          : await fetch(`/api/catatan/teks?bulan=*&company=${encodeURIComponent(company)}&kunci=${encodeURIComponent(b.kunci)}`, { method: "DELETE" });
        if (!res.ok) { const j = (await res.json().catch(() => ({}))) as { error?: string }; setPesan({ ok: false, teks: `${b.label}: ${j.error ?? "gagal disimpan"}` }); return; }
      }
      setPesan({ ok: true, teks: "Templat tersimpan." });
      router.refresh();
    } catch { setPesan({ ok: false, teks: "Server tidak dapat dihubungi." }); }
    finally { setSibuk(false); }
  }

  return (
    <div className="space-y-4">
      {bagian.map((b) => (
        <label key={b.kunci} className="block text-sm font-semibold">{b.label}
          <textarea className="mt-1.5 min-h-[64px] w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-normal outline-none focus:border-brand"
            value={isi[b.kunci]} placeholder={b.bawaan || "(tidak ditampilkan bila kosong)"} onChange={(e) => setIsi({ ...isi, [b.kunci]: e.target.value })} />
        </label>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50" disabled={sibuk || !berubah.length} onClick={() => void simpan()}>Simpan templat</button>
        {pesan && <span role="status" className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${pesan.ok ? "bg-good-soft text-emerald-800" : "bg-bad-soft text-red-800"}`}>{pesan.teks}</span>}
      </div>
    </div>
  );
}

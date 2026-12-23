"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function PanelCadangan() {
  const router = useRouter();
  const [pesan, setPesan] = useState<{ baik: boolean; teks: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function pulihkan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    if (!confirm("Pulihkan dari berkas ini?\n\nSELURUH data sekarang diganti dengan isi cadangan (termasuk pengguna). Keadaan sekarang disimpan dulu di folder cadangan/. Anda harus masuk lagi.")) return;
    setSibuk(true); setPesan(null);
    try {
      const res = await fetch("/api/cadangan", { method: "POST", body: new FormData(f) });
      const j = (await res.json().catch(() => ({}))) as { error?: string; pengaman?: string };
      if (res.ok) { alert(`Data dipulihkan. Keadaan sebelumnya disimpan sebagai cadangan/${j.pengaman}.`); router.replace("/masuk"); router.refresh(); return; }
      setPesan({ baik: false, teks: j.error ?? "Gagal." });
    } catch { setPesan({ baik: false, teks: "Server tidak dapat dihubungi." }); }
    setSibuk(false);
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm text-ink-soft">Satu berkas berisi seluruh data, logo, dokumen faktur, dan arsip laporan. Berkas ini memuat data keuangan dan sidik kata sandi: simpan di tempat aman.</p>
        <a href="/api/cadangan" className="inline-block rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">Unduh cadangan</a>
      </div>
      <form onSubmit={pulihkan} className="space-y-2 border-t border-line pt-4">
        <p className="text-sm font-bold">Pulihkan dari cadangan</p>
        <input type="file" name="file" accept=".gz" required className="text-sm" />
        <div><button type="submit" disabled={sibuk} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">{sibuk ? "Memulihkan…" : "Pulihkan"}</button></div>
        {pesan && <div role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm font-semibold text-red-800">{pesan.teks}</div>}
      </form>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function TombolPeriode({ bulan, terkunci }: { bulan: string; terkunci: boolean }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  async function panggil(url: string, body: object) {
    setSibuk(true); setPesan(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json();
      setPesan(res.ok ? (j.jurnal !== undefined ? `${j.jurnal} jurnal dibuat` : "selesai") : (j.error ?? "gagal"));
      router.refresh();
    } catch { setPesan("server tidak dapat dihubungi"); }
    setSibuk(false);
  }

  const tombol = "rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {!terkunci && <button className={tombol} disabled={sibuk} onClick={() => void panggil("/api/periode/hitung", { bulan })}>Hitung ulang</button>}
      {!terkunci && (
        <button className={tombol} disabled={sibuk}
          onClick={() => { if (confirm(`Kunci ${bulan}? Jurnal dibekukan dan tidak dihitung ulang lagi.`)) void panggil("/api/periode/kunci", { bulan, aksi: "kunci" }); }}>
          Kunci
        </button>
      )}
      {terkunci && (
        <button className={tombol} disabled={sibuk}
          onClick={() => { if (confirm(`Buka kunci ${bulan}?`)) void panggil("/api/periode/kunci", { bulan, aksi: "buka" }); }}>
          Buka kunci
        </button>
      )}
      {pesan && <span className="text-xs text-ink-soft">{pesan}</span>}
    </div>
  );
}

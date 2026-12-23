"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";

export type BarisArsip = { id: string; nama: string; format: string; periode: string; dibuat: string; ukuran: number; terkunci: boolean };

const ukuranTeks = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

/** Daftar dokumen satu jenis: unduh dan hapus. Urutan sudah ditentukan server (terbaru di atas). */
export default function TabelArsip({ baris }: { baris: BarisArsip[] }) {
  const router = useRouter();
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);

  async function hapus(b: BarisArsip) {
    if (!confirm(`Hapus ${b.nama} (${b.format.toUpperCase()}, dibuat ${b.dibuat}) dari Report Archive?`)) return;
    setSibuk(b.id); setGalat(null);
    try {
      const res = await fetch(`/api/arsip/${b.id}`, { method: "DELETE" });
      if (!res.ok) setGalat("Gagal menghapus dokumen."); else router.refresh();
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(null);
  }

  return (
    <div className="overflow-x-auto">
      {galat && <div role="alert" className="mb-3 rounded-lg bg-bad-soft px-3 py-2 text-xs font-semibold text-red-800">{galat}</div>}
      <table className="tabel-rapi w-full min-w-[720px] text-sm">
        <thead>
          <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
            <th className="text-left">Dokumen</th><th className="text-left">Format</th><th className="text-left">Periode</th>
            <th className="text-left">Dibuat</th><th className="text-right">Ukuran</th><th className="text-left">Status bulan</th><th className="text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {baris.map((b) => (
            <tr key={b.id} className="border-b border-line/60">
              <td className="font-medium">{b.nama}</td>
              <td><span className="rounded-md bg-canvas px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink-soft">{b.format}</span></td>
              <td>{b.periode}</td>
              <td className="tabular-nums">{b.dibuat}</td>
              <td className="text-right tabular-nums">{ukuranTeks(b.ukuran)}</td>
              <td><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${b.terkunci ? "bg-good-soft text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{b.terkunci ? "Dikunci" : "Draf"}</span></td>
              <td className="text-right">
                <a href={`/api/arsip/${b.id}`} download className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft hover:bg-canvas hover:text-brand" title="Unduh" aria-label={`Unduh ${b.nama}`}><Ikon nama="unduh" className="h-4 w-4" /></a>
                <button type="button" disabled={sibuk === b.id} onClick={() => void hapus(b)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft hover:bg-canvas hover:text-red-600 disabled:opacity-40" title="Hapus" aria-label={`Hapus ${b.nama}`}><Ikon nama="sampah" className="h-4 w-4" /></button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

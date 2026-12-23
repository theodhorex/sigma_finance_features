"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";

const MAKS = 10 * 1024 * 1024;
const kecil = "inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-surface text-ink-soft transition-colors disabled:opacity-40";

function ukuranTeks(b: number) { return b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`; }

/** Dokumen faktur pada satu baris: lihat, unduh, ganti, hapus; atau unggah bila belum ada. */
export default function BerkasFaktur({ id, nama, ukuran }: { id: string; nama: string | null; ukuran: number | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function unggah(f: File) {
    setGalat(null);
    if (f.size > MAKS) { setGalat("Maksimal 10 MB."); return; }
    setSibuk(true);
    try {
      const fd = new FormData(); fd.append("berkas", f);
      const res = await fetch(`/api/faktur/${id}/berkas`, { method: "POST", body: fd });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setGalat(j.error ?? "Gagal mengunggah."); else router.refresh();
    } catch { setGalat("Server tidak dapat dihubungi."); }
    finally { setSibuk(false); if (input.current) input.current.value = ""; }
  }
  async function hapus() {
    if (!confirm(`Hapus dokumen "${nama}" dari faktur ini?`)) return;
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(`/api/faktur/${id}/berkas`, { method: "DELETE" });
      if (res.ok) router.refresh(); else setGalat(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal menghapus.");
    } catch { setGalat("Server tidak dapat dihubungi."); }
    finally { setSibuk(false); }
  }

  const pilih = <input ref={input} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void unggah(f); }} />;
  return (
    <div className="min-w-[170px]">
      {pilih}
      {nama ? (
        <div className="flex items-center gap-1.5">
          <a href={`/api/faktur/${id}/berkas`} target="_blank" rel="noopener" className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-brand hover:underline" title={`Lihat ${nama}`}>
            <Ikon nama="dokumen" className="h-4 w-4 shrink-0" />
            <span className="max-w-[120px] truncate">{nama}</span>
          </a>
          {ukuran ? <span className="shrink-0 text-[10px] text-ink-soft">{ukuranTeks(ukuran)}</span> : null}
          <a className={`${kecil} hover:border-brand hover:text-brand`} href={`/api/faktur/${id}/berkas?unduh=1`} title="Unduh" aria-label="Unduh dokumen"><Ikon nama="unduh" className="h-3.5 w-3.5" /></a>
          <button className={`${kecil} hover:border-brand hover:text-brand`} title="Ganti dokumen" aria-label="Ganti dokumen" disabled={sibuk} onClick={() => input.current?.click()}><Ikon nama="unggah" className="h-3.5 w-3.5" /></button>
          <button className={`${kecil} hover:border-red-400 hover:text-red-600`} title="Hapus dokumen" aria-label="Hapus dokumen" disabled={sibuk} onClick={() => void hapus()}><Ikon nama="silang" className="h-3.5 w-3.5" /></button>
        </div>
      ) : (
        <button className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft hover:border-brand hover:text-brand disabled:opacity-50" disabled={sibuk} onClick={() => input.current?.click()}>
          <Ikon nama="unggah" className="h-3.5 w-3.5" /> {sibuk ? "Mengunggah…" : "Unggah dokumen"}
        </button>
      )}
      {galat && <div role="alert" className="mt-1 text-[11px] font-semibold text-red-700">{galat}</div>}
    </div>
  );
}

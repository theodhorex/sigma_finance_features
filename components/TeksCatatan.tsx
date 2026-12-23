"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";

/** Satu paragraf Catatan yang bisa diubah untuk bulan ini saja. Tombol hanya tampil di layar (tidak ikut PDF/cetak). */
export default function TeksCatatan({ bulan, companyId, kunci, teks, diubah }: { bulan: string; companyId: string; kunci: string; teks: string; diubah: boolean }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [draf, setDraf] = useState(teks);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function kirim(metode: "PUT" | "DELETE"): Promise<void> {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(metode === "PUT" ? "/api/catatan/teks" : `/api/catatan/teks?bulan=${bulan}&company=${companyId}&kunci=${encodeURIComponent(kunci)}`, {
        method: metode, headers: { "Content-Type": "application/json" }, body: metode === "PUT" ? JSON.stringify({ bulan, company: companyId, kunci, teks: draf }) : undefined,
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setGalat(j.error ?? "Gagal menyimpan."); return; }
      setEdit(false);
      router.refresh();
    } catch { setGalat("Server tidak dapat dihubungi."); }
    finally { setSibuk(false); }
  }

  if (!edit) {
    return (
      <>
        {teks}
        <span className="no-print ml-1.5 inline-flex items-center gap-1 align-middle">
          <button className="inline-flex h-5 w-5 items-center justify-center rounded text-ink-soft/70 hover:bg-canvas hover:text-brand" title="Ubah teks ini (hanya bulan ini)" aria-label="Ubah teks" onClick={() => { setDraf(teks); setGalat(null); setEdit(true); }}>
            <Ikon nama="pensil" className="h-3.5 w-3.5" />
          </button>
          {diubah && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700">diubah</span>}
        </span>
      </>
    );
  }
  return (
    <span className="no-print block rounded-lg bg-brand-soft/50 p-3">
      <textarea className="min-h-[90px] w-full rounded-lg border border-line bg-surface px-3 py-2 text-xs leading-relaxed outline-none focus:border-brand" value={draf} autoFocus onChange={(e) => setDraf(e.target.value)} />
      <span className="mt-1 block text-[11px] leading-snug text-ink-soft">
        Hanya berlaku untuk bulan ini. Isian otomatis: <code>{"{bulan}"}</code> <code>{"{tanggal_akhir}"}</code> <code>{"{batas_aset}"}</code> <code>{"{umur_tahun}"}</code>. Angka yang diketik langsung tidak ikut berubah otomatis.
      </span>
      {galat && <span role="alert" className="mt-2 block rounded bg-bad-soft px-2 py-1 text-xs text-red-700">{galat}</span>}
      <span className="mt-2 flex flex-wrap items-center gap-2">
        <TombolSimpan disabled={sibuk} onClick={() => void kirim("PUT")} />
        <TombolBatal disabled={sibuk} onClick={() => setEdit(false)} />
        {diubah && <button className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-amber-700 hover:border-amber-400 disabled:opacity-50" disabled={sibuk} onClick={() => { if (confirm("Kembalikan teks ini ke bawaan?")) void kirim("DELETE"); }}>Kembalikan ke default</button>}
      </span>
    </span>
  );
}

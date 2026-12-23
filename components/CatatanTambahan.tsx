"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";

type Item = { id: string; nomor: number; judul: string; teks: string };
const kotak = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";

/** Catatan buatan sendiri untuk bulan ini (Catatan 11, 12, …). Tombol tambah/ubah/hapus hanya tampil di layar. */
export default function CatatanTambahan({ bulan, companyId, daftar, bisaEdit }: { bulan: string; companyId: string; daftar: Item[]; bisaEdit: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState<{ id: string | null; judul: string; teks: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function kirim(url: string, metode: "POST" | "PATCH" | "DELETE", body?: object): Promise<boolean> {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(url, { method: metode, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setGalat(j.error ?? "Gagal menyimpan."); return false; }
      router.refresh();
      return true;
    } catch { setGalat("Server tidak dapat dihubungi."); return false; }
    finally { setSibuk(false); }
  }
  async function simpan() {
    if (!form) return;
    const ok = await kirim(form.id ? `/api/catatan/tambahan/${form.id}` : "/api/catatan/tambahan", form.id ? "PATCH" : "POST", { bulan, company: companyId, judul: form.judul, teks: form.teks });
    if (ok) setForm(null);
  }
  async function hapus(x: Item) {
    if (confirm(`Hapus Catatan ${x.nomor}. ${x.judul}?`)) await kirim(`/api/catatan/tambahan/${x.id}`, "DELETE");
  }

  return (
    <>
      {daftar.map((x) => (
        <div key={x.id} className="break-inside-avoid">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-bold">
            {x.nomor}. {x.judul}
            {bisaEdit && (
              <span className="no-print inline-flex gap-1 font-normal">
                <button className="inline-flex h-5 w-5 items-center justify-center rounded text-ink-soft/70 hover:bg-canvas hover:text-brand" title="Ubah catatan" aria-label={`Ubah catatan ${x.nomor}`} onClick={() => { setGalat(null); setForm({ id: x.id, judul: x.judul, teks: x.teks }); }}><Ikon nama="pensil" className="h-3.5 w-3.5" /></button>
                <button className="inline-flex h-5 w-5 items-center justify-center rounded text-ink-soft/70 hover:bg-canvas hover:text-red-600" title="Hapus catatan" aria-label={`Hapus catatan ${x.nomor}`} disabled={sibuk} onClick={() => void hapus(x)}><Ikon nama="sampah" className="h-3.5 w-3.5" /></button>
              </span>
            )}
          </h3>
          <p className="whitespace-pre-line text-xs">{x.teks}</p>
        </div>
      ))}
      {bisaEdit && (
        <div className="no-print">
          <button className="inline-flex items-center gap-2 rounded-lg border border-dashed border-line bg-surface px-4 py-2 text-xs font-semibold text-ink-soft hover:border-brand hover:text-brand" onClick={() => { setGalat(null); setForm({ id: null, judul: "", teks: "" }); }}>
            <Ikon nama="tambah" className="h-4 w-4" /> Tambah catatan
          </button>
        </div>
      )}
      {form && (
        <Modal judul={form.id ? "Ubah catatan" : "Tambah catatan"} onTutup={() => setForm(null)}>
          <div className="space-y-4">
            <p className="rounded-lg bg-netral-soft px-3 py-2 text-xs text-ink-soft">Catatan ini hanya muncul di laporan bulan ini, setelah Catatan 10, dan ikut PDF. Nomornya otomatis.</p>
            <label className="block text-sm font-semibold">Judul
              <input className={`${kotak} mt-1.5 font-normal`} value={form.judul} maxLength={150} autoFocus placeholder="mis. Peristiwa setelah tanggal pelaporan" onChange={(e) => setForm({ ...form, judul: e.target.value })} />
            </label>
            <label className="block text-sm font-semibold">Isi <span className="font-normal text-ink-soft">(baris kosong = paragraf baru)</span>
              <textarea className={`${kotak} mt-1.5 min-h-[140px] font-normal leading-relaxed`} value={form.teks} onChange={(e) => setForm({ ...form, teks: e.target.value })} />
            </label>
            {galat && <div role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-red-700">{galat}</div>}
            <div className="flex justify-end gap-2">
              <TombolBatal onClick={() => setForm(null)} />
              <TombolSimpan disabled={sibuk} onClick={() => void simpan()} />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

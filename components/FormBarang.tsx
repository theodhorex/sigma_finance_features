"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";
import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";

export type IsianBarang = { companyId: string; sku: string; nama: string; varian: string; kategori: string; hargaJual: string; hpp: string; stok: string; satuan: string; pemasok: string; lokasi: string };
const KOSONG: IsianBarang = { companyId: "", sku: "", nama: "", varian: "", kategori: "", hargaJual: "", hpp: "", stok: "", satuan: "pcs", pemasok: "", lokasi: "" };
const kol = "mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-normal outline-none focus:border-brand";
const ikon = "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft hover:text-brand";

function Formulir({ id, awal, lini, onTutup }: { id: string | null; awal: IsianBarang; lini: { id: string; nama: string }[]; onTutup: () => void }) {
  const router = useRouter();
  const [f, setF] = useState(awal);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const set = (k: keyof IsianBarang, v: string) => setF((x) => ({ ...x, [k]: v }));
  async function simpan() {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(`/api/persediaan/barang${id ? `?id=${id}` : ""}`, { method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      if (res.ok) { router.refresh(); onTutup(); }
      else setGalat(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal menyimpan.");
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }
  const isian = (judul: string, k: keyof IsianBarang, penuh = false) => (
    <label className={`text-sm font-semibold ${penuh ? "sm:col-span-2" : ""}`}>{judul}<input className={kol} value={f[k]} onChange={(e) => set(k, e.target.value)} /></label>
  );
  return (
    <Modal judul={id ? "Ubah barang" : "Tambah barang"} onTutup={onTutup}>
      <div className="grid gap-4 sm:grid-cols-2">
        {!id && lini.length > 1 && (
          <label className="text-sm font-semibold sm:col-span-2">Lini usaha<select className={kol} value={f.companyId} onChange={(e) => set("companyId", e.target.value)}>{lini.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}</select></label>
        )}
        {isian("SKU", "sku")}{isian("Satuan", "satuan")}
        {isian("Nama barang", "nama", true)}
        {isian("Varian", "varian")}{isian("Kategori", "kategori")}
        {isian("Harga jual (Rp)", "hargaJual")}{isian("HPP (Rp, boleh kosong)", "hpp")}
        {isian("Stok", "stok")}{isian("Rak", "lokasi")}
        {isian("Pemasok", "pemasok", true)}
      </div>
      <p className="mt-3 text-xs text-ink-soft">Data daftar barang saja: tidak membuat jurnal dan belum mengubah Neraca.</p>
      {galat && <div role="alert" className="mt-3 rounded-lg bg-bad-soft px-3 py-2 text-sm text-red-700">{galat}</div>}
      <div className="mt-5 flex justify-end gap-2"><TombolBatal onClick={onTutup} /><TombolSimpan disabled={sibuk} onClick={() => void simpan()} /></div>
    </Modal>
  );
}

export function TambahBarang({ lini, liniAwal }: { lini: { id: string; nama: string }[]; liniAwal: string }) {
  const [buka, setBuka] = useState(false);
  const pilihan = liniAwal ? lini.filter((l) => l.id === liniAwal) : lini;
  return (
    <>
      <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover" onClick={() => setBuka(true)}><Ikon nama="tambah" className="h-4 w-4" /> Tambah barang</button>
      {buka && <Formulir id={null} lini={pilihan} awal={{ ...KOSONG, companyId: pilihan[0]?.id ?? "" }} onTutup={() => setBuka(false)} />}
    </>
  );
}

export function AksiBarang({ id, data }: { id: string; data: IsianBarang }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  async function hapus() {
    if (!confirm(`Hapus barang "${data.nama}"?`)) return;
    const res = await fetch(`/api/persediaan/barang?id=${id}`, { method: "DELETE" });
    if (res.ok) router.refresh(); else alert(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal menghapus.");
  }
  return (
    <>
      <button type="button" className={`${ikon} mr-1`} title="Ubah" aria-label={`Ubah ${data.nama}`} onClick={() => setBuka(true)}><Ikon nama="pensil" className="h-4 w-4" /></button>
      <button type="button" className={ikon} title="Hapus" aria-label={`Hapus ${data.nama}`} onClick={() => void hapus()}><Ikon nama="sampah" className="h-4 w-4" /></button>
      {buka && <Formulir id={id} lini={[]} awal={data} onTutup={() => setBuka(false)} />}
    </>
  );
}

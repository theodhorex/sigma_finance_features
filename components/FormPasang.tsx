"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const kelas = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm";
const ISIAN: [string, string, string][] = [
  ["namaPerusahaan", "Nama perusahaan", ""], ["alamat", "Alamat", ""], ["kontak", "Kontak (telepon, email, situs)", ""], ["kota", "Kota penandatanganan", ""],
  ["direkturNama", "Nama penyetuju laporan", ""], ["direkturJabatan", "Jabatan penyetuju", "Direktur"], ["penyusunNama", "Nama penyusun laporan", ""], ["penyusunJabatan", "Jabatan penyusun", "Penyusun"],
];

export default function FormPasang() {
  const router = useRouter();
  const [lini, setLini] = useState([{ kode: "", nama: "" }]);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const ubah = (i: number, k: "kode" | "nama", v: string) => setLini((l) => l.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const isian = Object.fromEntries(new FormData(e.currentTarget));
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch("/api/pasang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...isian, lini }) });
      if (res.ok) { router.refresh(); setSibuk(false); return; }
      setGalat(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal.");
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }

  return (
    <form onSubmit={kirim} className="space-y-5">
      <p className="text-sm text-ink-soft">Bagan akun umum, peta peran akun, dan kategori dasar ikut dipasang. Semuanya bisa diubah di Pengaturan.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {ISIAN.map(([k, label, bawaan]) => <label key={k} className="block text-sm font-semibold">{label}<input name={k} defaultValue={bawaan} required className={kelas} /></label>)}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-bold">Lini bisnis (baris pertama = lini utama)</legend>
        {lini.map((l, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <input aria-label={`Kode lini ${i + 1}`} placeholder="Kode, mis. TKO" value={l.kode} onChange={(e) => ubah(i, "kode", e.target.value.toUpperCase())} maxLength={10} required className="w-36 rounded-lg border border-line bg-surface px-3 py-2 text-sm" />
            <input aria-label={`Nama lini ${i + 1}`} placeholder="Nama lini" value={l.nama} onChange={(e) => ubah(i, "nama", e.target.value)} maxLength={60} required className="min-w-[220px] flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm" />
            {lini.length > 1 && <button type="button" onClick={() => setLini((x) => x.filter((_, j) => j !== i))} className="rounded-lg border border-line px-3 text-sm font-semibold">Hapus</button>}
          </div>
        ))}
        <button type="button" onClick={() => setLini((x) => [...x, { kode: "", nama: "" }])} className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:border-brand">+ Tambah lini</button>
      </fieldset>
      <label className="block max-w-md text-sm font-semibold">Nama rekening utama (boleh kosong)<input name="rekening" placeholder="Persis seperti di data transaksi" className={kelas} /></label>
      {galat && <div role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm font-semibold text-red-800">{galat}</div>}
      <button type="submit" disabled={sibuk} className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">{sibuk ? "Memasang…" : "Pasang"}</button>
    </form>
  );
}

"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import type { PengaturanLaporan } from "@/lib/pengaturan-laporan";

type Isi = Omit<PengaturanLaporan, "adaLogo">;
const KOLOM: { kunci: keyof Isi; label: string; panjang?: boolean }[] = [
  { kunci: "namaPerusahaan", label: "Nama perusahaan" },
  { kunci: "alamat", label: "Alamat", panjang: true },
  { kunci: "kontak", label: "Kontak (website, email, telepon)" },
  { kunci: "kota", label: "Kota penandatanganan (tanggal = hari terakhir bulan laporan)" },
  { kunci: "direkturNama", label: "Direktur Utama (nama)" },
  { kunci: "direkturJabatan", label: "Direktur Utama (jabatan)" },
  { kunci: "penyusunNama", label: "Penyusun Laporan Keuangan (nama)" },
  { kunci: "penyusunJabatan", label: "Penyusun Laporan Keuangan (jabatan)" },
];

/** Pengaturan > Laporan Keuangan: identitas dan penandatangan yang dipakai kop dan kolom TTD pada keluaran Generate Report. */
export default function FormLaporan({ awal, adaLogo, company }: { awal: Isi; adaLogo: boolean; company: string }) {
  const q = `company=${encodeURIComponent(company)}`;
  const router = useRouter();
  const [isi, setIsi] = useState<Isi>(awal);
  const [logoAda, setLogoAda] = useState(adaLogo);
  const [versiLogo, setVersiLogo] = useState(0);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const berkas = useRef<HTMLInputElement>(null);
  const berubah = KOLOM.some((k) => isi[k.kunci] !== awal[k.kunci]);

  async function simpan() {
    setSibuk(true); setPesan(null);
    try {
      const res = await fetch(`/api/laporan-pengaturan?${q}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isi) });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) { setPesan({ ok: true, teks: "Tersimpan. Berlaku untuk laporan yang digenerate berikutnya." }); router.refresh(); }
      else setPesan({ ok: false, teks: j.error ?? "Gagal menyimpan." });
    } catch { setPesan({ ok: false, teks: "Server tidak dapat dihubungi." }); }
    setSibuk(false);
  }

  async function unggah(f: File | undefined) {
    if (!f) return;
    setSibuk(true); setPesan(null);
    try {
      const form = new FormData();
      form.set("berkas", f);
      const res = await fetch(`/api/laporan-pengaturan/logo?${q}`, { method: "POST", body: form });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) { setLogoAda(true); setVersiLogo((v) => v + 1); setPesan({ ok: true, teks: "Logo diganti." }); router.refresh(); }
      else setPesan({ ok: false, teks: j.error ?? "Gagal mengunggah logo." });
    } catch { setPesan({ ok: false, teks: "Server tidak dapat dihubungi." }); }
    if (berkas.current) berkas.current.value = "";
    setSibuk(false);
  }

  async function logoBawaan() {
    if (!confirm("Hapus logo ini?")) return;
    setSibuk(true); setPesan(null);
    try {
      const res = await fetch(`/api/laporan-pengaturan/logo?${q}`, { method: "DELETE" });
      if (res.ok) { setLogoAda(false); setVersiLogo((v) => v + 1); setPesan({ ok: true, teks: "Logo dihapus." }); router.refresh(); }
      else setPesan({ ok: false, teks: "Gagal menghapus logo." });
    } catch { setPesan({ ok: false, teks: "Server tidak dapat dihubungi." }); }
    setSibuk(false);
  }

  const input = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-4 sm:grid-cols-2">
        {KOLOM.map((k) => (
          <label key={k.kunci} className={`block text-sm ${k.panjang ? "sm:col-span-2" : ""}`}>
            <span className="mb-1 block text-xs font-semibold text-ink-soft">{k.label}</span>
            {k.panjang
              ? <textarea className={`${input} min-h-[72px]`} value={isi[k.kunci]} onChange={(e) => setIsi({ ...isi, [k.kunci]: e.target.value })} maxLength={300} />
              : <input className={input} value={isi[k.kunci]} onChange={(e) => setIsi({ ...isi, [k.kunci]: e.target.value })} maxLength={150} />}
          </label>
        ))}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <TombolSimpan disabled={sibuk || !berubah} onClick={() => void simpan()} />
          {berubah && <TombolBatal judul="Batalkan perubahan" onClick={() => setIsi(awal)} />}
          {pesan && <span role="status" className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${pesan.ok ? "bg-good-soft text-emerald-800" : "bg-bad-soft text-red-800"}`}>{pesan.teks}</span>}
        </div>
      </div>

      <div className="space-y-3">
        <div className="text-xs font-semibold text-ink-soft">Logo perusahaan</div>
        <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-line bg-canvas p-4">
          {logoAda
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={`/api/laporan-pengaturan/logo?${q}&v=${versiLogo}`} alt="Logo perusahaan" className="max-h-full max-w-full object-contain" />
            : <span className="text-xs text-ink-soft">Belum ada logo</span>}
        </div>
        <p className="text-xs text-ink-soft">{logoAda ? "Logo yang diunggah." : "Tanpa logo, kop hanya berupa tulisan."} Dipakai di kop PDF. PNG (latar transparan lebih baik), JPG, atau WEBP, maksimal 2 MB.</p>
        <div className="flex flex-wrap gap-2">
          <input ref={berkas} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="unggah-logo" onChange={(e) => void unggah(e.target.files?.[0])} />
          <label htmlFor="unggah-logo" className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-brand ${sibuk ? "pointer-events-none opacity-50" : ""}`}>
            <Ikon nama="unggah" className="h-4 w-4" /> Upload logo
          </label>
          {logoAda && <button type="button" disabled={sibuk} onClick={() => void logoBawaan()} className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-brand disabled:opacity-50">Hapus logo</button>}
        </div>
      </div>
    </div>
  );
}

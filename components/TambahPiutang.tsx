"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";
import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";

const kol = "mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-normal outline-none focus:border-brand";

/** Tombol + piutang/proyek baru. liniAwal "" = pengguna memilih lini. */
export default function TambahPiutang({ lini, liniAwal, label = "Tambah piutang" }: { lini: { id: string; nama: string; utama: boolean }[]; liniAwal: string; label?: string }) {
  const router = useRouter();
  const kosong = { nama: "", klien: "", jenis: "PROYEK", companyId: liniAwal || lini[0]?.id || "", status: "Sedang berjalan", harga: "", tanggalMulai: "", tanggalSelesai: "", catatan: "" };
  const [f, setF] = useState<typeof kosong | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const set = (k: keyof typeof kosong, v: string) => setF((x) => (x ? { ...x, [k]: v } : x));

  async function simpan() {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch("/api/proyek", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      if (res.ok) { setF(null); router.refresh(); }
      else setGalat(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal menyimpan.");
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }

  const isian = (judul: string, k: keyof typeof kosong, tipe = "text", penuh = false) => (
    <label className={`text-sm font-semibold ${penuh ? "sm:col-span-2" : ""}`}>{judul}
      <input type={tipe} className={kol} value={f?.[k] ?? ""} onChange={(e) => set(k, e.target.value)} />
    </label>
  );
  return (
    <>
      <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover" onClick={() => { setF(kosong); setGalat(null); }}>
        <Ikon nama="tambah" className="h-4 w-4" /> {label}
      </button>
      {f && (
        <Modal judul={label} onTutup={() => setF(null)}>
          <div className="grid gap-4 sm:grid-cols-2">
            {isian("Nama proyek / penjualan", "nama", "text", true)}
            {isian("Klien / pembeli", "klien")}
            <label className="text-sm font-semibold">Jenis
              <select className={kol} value={f.jenis} onChange={(e) => set("jenis", e.target.value)}><option value="PROYEK">Proyek</option><option value="PENJUALAN">Penjualan</option><option value="PENGADAAN">Pengadaan</option></select>
            </label>
            {!liniAwal && (
              <label className="text-sm font-semibold">Lini usaha
                <select className={kol} value={f.companyId} onChange={(e) => set("companyId", e.target.value)}>{lini.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}</select>
              </label>
            )}
            <label className="text-sm font-semibold">Status
              <select className={kol} value={f.status} onChange={(e) => set("status", e.target.value)}><option>Sedang berjalan</option><option>Belum dibayar</option><option>Done</option></select>
            </label>
            {isian("Nilai (Rp)", "harga")}
            {isian("Tanggal mulai", "tanggalMulai", "date")}
            {isian("Tanggal selesai (BAST)", "tanggalSelesai", "date")}
            {isian("Catatan", "catatan", "text", true)}
          </div>
          <p className="mt-3 text-xs text-ink-soft">
            “Sudah diterima” dihitung dari transaksi yang diberi nama proyek ini, bukan diisi di sini.
            {lini.find((l) => l.id === f.companyId)?.utama && " Di lini utama, tanggal selesai membuat pendapatan proyek diakui di jurnal saat Sinkron."}
          </p>
          {galat && <div role="alert" className="mt-3 rounded-lg bg-bad-soft px-3 py-2 text-sm text-red-700">{galat}</div>}
          <div className="mt-5 flex justify-end gap-2"><TombolBatal onClick={() => setF(null)} /><TombolSimpan disabled={sibuk} onClick={() => void simpan()} /></div>
        </Modal>
      )}
    </>
  );
}

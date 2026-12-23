"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLini } from "@/components/LiniContext";
import type { Jenis, Medan } from "@/lib/persediaan-impor";

type Pratinjau = { header: string[]; peta: Record<string, string>; dikenal: boolean; kurang: string[]; contoh: Record<string, unknown>[]; jumlahBaris: number };
type Hasil = { dibuat: number; diperbarui: number; dilewati: number; ditolak: { baris: number; alasan: string }[]; catatan: string[] };
const NAMA: Record<Jenis, string> = { produk: "Produk", bom: "BoM (resep)", nota: "Nota Pembelian", penjualan: "Penjualan" };
const kol = "rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";

/** Unggah berkas Persediaan: 1) pilih jenis + berkas -> pratinjau & pemetaan kolom, 2) konfirmasi -> simpan. Pemetaan diingat. */
export default function UnggahPersediaan({ medan: MEDAN, liniAwal }: { medan: Record<Jenis, Medan[]>; liniAwal?: string }) {
  const router = useRouter();
  const [jenis, setJenis] = useState<Jenis>("produk");
  const lini = useLini().daftar.filter((c) => c.fiturPersediaan);
  const [company, setCompany] = useState(liniAwal ?? lini[0]?.id ?? "");
  const [berkas, setBerkas] = useState<File | null>(null);
  const [pra, setPra] = useState<Pratinjau | null>(null);
  const [peta, setPeta] = useState<Record<string, string>>({});
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [galat, setGalat] = useState("");
  const [sibuk, setSibuk] = useState(false);

  async function kirim(langkah: "pratinjau" | "simpan") {
    if (!berkas) return;
    setSibuk(true); setGalat("");
    const f = new FormData();
    f.set("jenis", jenis); f.set("berkas", berkas); f.set("langkah", langkah); f.set("company", company); f.set("peta", JSON.stringify(peta));
    try {
      const r = await fetch("/api/persediaan", { method: "POST", body: f });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Gagal.");
      if (langkah === "pratinjau") { setPra(j.pratinjau); setPeta(j.pratinjau.peta); setHasil(null); }
      else { setHasil(j.hasil); setPra(null); router.refresh(); }
    } catch (e) { setGalat(e instanceof Error ? e.message : "Gagal."); } finally { setSibuk(false); }
  }
  const kurang = MEDAN[jenis].filter((m) => m.wajib && !peta[m.id]).map((m) => m.label);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-semibold">Jenis berkas<select className={`${kol} mt-1 block`} value={jenis} onChange={(e) => { setJenis(e.target.value as Jenis); setPra(null); setHasil(null); }}>
          {(Object.keys(NAMA) as Jenis[]).map((j) => <option key={j} value={j}>{NAMA[j]}</option>)}</select></label>
        <label className="text-xs font-semibold">Lini bawaan<select className={`${kol} mt-1 block`} value={company} onChange={(e) => setCompany(e.target.value)}>
          {lini.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}</select></label>
        <label className="text-xs font-semibold">Berkas (xlsx / csv)<input type="file" accept=".xlsx,.xls,.csv" className={`${kol} mt-1 block`} onChange={(e) => { setBerkas(e.target.files?.[0] ?? null); setPra(null); setHasil(null); }} /></label>
        <button disabled={!berkas || sibuk} onClick={() => kirim("pratinjau")} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{sibuk && !pra ? "Membaca..." : "Baca berkas"}</button>
        <a className="text-sm text-brand underline" href={`/api/persediaan/template?jenis=${jenis}`}>Unduh template {NAMA[jenis]}</a>
      </div>
      <p className="text-xs text-ink-soft">Lini bawaan dipakai bila berkas tidak punya kolom Lini. Kolom yang namanya berbeda dikenali otomatis; cukup konfirmasi pemetaannya sekali, lalu berkas berbentuk sama akan langsung terbaca.</p>
      {galat && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{galat}</p>}

      {pra && (
        <div className="rounded-xl border border-line p-4">
          <p className="mb-3 text-sm font-semibold">{pra.jumlahBaris} baris terbaca. {pra.dikenal ? "Pemetaan kolom dikenali dari unggahan sebelumnya." : "Periksa pemetaan kolom berikut (baru, belum tersimpan)."}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MEDAN[jenis].map((m) => (
              <label key={m.id} className="text-xs font-semibold">{m.label}{m.wajib && <span className="text-red-600"> *</span>}
                <select className={`${kol} mt-1 block w-full`} value={peta[m.id] ?? ""} onChange={(e) => setPeta((p) => { const n = { ...p }; if (e.target.value) n[m.id] = e.target.value; else delete n[m.id]; return n; })}>
                  <option value="">(tidak ada)</option>{pra.header.map((h) => <option key={h} value={h}>{h}</option>)}
                </select></label>
            ))}
          </div>
          <div className="mt-3 overflow-x-auto"><table className="tabel-rapi w-full text-xs"><thead><tr>{pra.header.map((h) => <th key={h} className="text-left">{h}</th>)}</tr></thead>
            <tbody>{pra.contoh.map((r, i) => <tr key={i}>{pra.header.map((h) => <td key={h}>{String(r[h] ?? "")}</td>)}</tr>)}</tbody></table></div>
          {kurang.length > 0 && <p className="mt-3 text-sm text-red-700">Kolom wajib belum dipetakan: {kurang.join(", ")}</p>}
          <button disabled={sibuk || kurang.length > 0} onClick={() => kirim("simpan")} className="mt-4 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{sibuk ? "Menyimpan..." : "Konfirmasi dan simpan"}</button>
        </div>
      )}

      {hasil && (
        <div className="rounded-xl border border-line p-4 text-sm">
          <p className="font-semibold">Selesai: {hasil.dibuat} dibuat, {hasil.diperbarui} diperbarui, {hasil.dilewati} dilewati, {hasil.ditolak.length} ditolak.</p>
          {hasil.catatan.map((c, i) => <p key={i} className="mt-1 text-ink-soft">{c}</p>)}
          {hasil.ditolak.length > 0 && <ul className="mt-2 list-disc pl-5 text-red-700">{hasil.ditolak.slice(0, 30).map((d, i) => <li key={i}>Baris {d.baris}: {d.alasan}</li>)}{hasil.ditolak.length > 30 && <li>... dan {hasil.ditolak.length - 30} lainnya</li>}</ul>}
          <p className="mt-3 text-ink-soft">Agar HPP masuk ke Laporan Keuangan, klik <b>Sinkron</b> di halaman Laporan Keuangan untuk bulan terkait.</p>
        </div>
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Hasil = { ok: boolean; pesan: string; rincian?: string[] };
type Pemetaan = { file: File; header: string[]; peta: Record<string, string>; contoh: Record<string, unknown>[] };
export type MedanUi = { id: string; label: string; wajib: boolean };

const kelas = "w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm";

export default function ImporClient({ medan }: { medan: MedanUi[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [hasil, setHasil] = useState<Hasil[]>([]);
  const [antre, setAntre] = useState<Pemetaan[]>([]);
  const [sibuk, setSibuk] = useState(false);

  async function kirim(file: File, peta?: Record<string, string>): Promise<{ hasil?: Hasil; peta?: Pemetaan }> {
    const fd = new FormData();
    fd.append("file", file);
    if (peta) fd.append("peta", JSON.stringify(peta));
    try {
      const res = await fetch("/api/import", { method: "POST", body: fd });
      const j = await res.json();
      const rinci = (d: { baris: number; alasan: string }[] | undefined) => (d ?? []).map((x) => `baris ${x.baris}: ${x.alasan}`);
      if (!res.ok) return { hasil: { ok: false, pesan: `${file.name}: ${j.error ?? "gagal"}`, rincian: rinci(j.ditolak) } };
      if (j.perluPemetaan) return { peta: { file, header: j.header, peta: j.peta, contoh: j.contoh } };
      return { hasil: { ok: true, pesan: `${file.name}: ${j.arah}, ${j.tersimpan} baris tersimpan (periode ${j.periode ?? "?"})${j.ditolak ? `, ${j.ditolak} ditolak` : ""}`, rincian: rinci(j.contohDitolak) } };
    } catch {
      return { hasil: { ok: false, pesan: `${file.name}: server tidak dapat dihubungi` } };
    }
  }

  async function unggah(files: FileList | null) {
    if (!files || files.length === 0) return;
    setSibuk(true);
    const baru: Hasil[] = [], perlu: Pemetaan[] = [];
    for (const file of Array.from(files)) {
      const r = await kirim(file);
      if (r.hasil) baru.push(r.hasil);
      if (r.peta) perlu.push(r.peta);
    }
    setHasil(baru); setAntre(perlu); setSibuk(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  async function simpanPemetaan(e: React.FormEvent) {
    e.preventDefault();
    setSibuk(true);
    const p = antre[0];
    const r = await kirim(p.file, Object.fromEntries(Object.entries(p.peta).filter(([, v]) => v)));
    if (r.hasil) setHasil((h) => [...h, r.hasil!]);
    if (r.hasil?.ok) setAntre((a) => a.slice(1));
    setSibuk(false);
    router.refresh();
  }
  const ubah = (id: string, v: string) => setAntre((a) => [{ ...a[0], peta: { ...a[0].peta, [id]: v } }, ...a.slice(1)]);
  const p = antre[0];

  return (
    <div className="space-y-4">
      <label
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-canvas px-6 py-12 text-center hover:border-brand"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void unggah(e.dataTransfer.files); }}
      >
        <span className="text-[15px] font-semibold text-ink">{sibuk ? "Mengunggah…" : "Klik atau seret berkas transaksi (CSV/Excel) ke sini"}</span>
        <span className="text-sm text-ink-soft">Templat sistem, ekspor Pemasukan / Pengeluaran / Pindah Akun, atau berkas lain (kolomnya dipetakan sekali).</span>
        <input ref={input} type="file" accept=".xlsx,.csv" multiple className="hidden" disabled={sibuk} onChange={(e) => void unggah(e.target.files)} />
      </label>
      <a className="text-sm text-brand underline" href="/api/import/templat">Unduh templat transaksi</a>

      {p && (
        <form onSubmit={simpanPemetaan} className="space-y-3 rounded-xl border border-line p-4">
          <h3 className="text-sm font-bold">Petakan kolom: {p.file.name}</h3>
          <p className="text-xs text-ink-soft">Pilih judul kolom berkas untuk tiap isian. Pemetaan diingat untuk berkas berbentuk sama.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {medan.map((m) => (
              <label key={m.id} className="text-sm font-semibold">{m.label}{m.wajib ? " *" : ""}
                <select className={kelas} value={p.peta[m.id] ?? ""} required={m.wajib} onChange={(e) => ubah(m.id, e.target.value)}>
                  <option value="">(tidak ada)</option>
                  {p.header.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
            ))}
            <label className="text-sm font-semibold">Bila tidak ada kolom Jenis
              <select className={kelas} value={p.peta._arah ?? ""} onChange={(e) => ubah("_arah", e.target.value)}>
                <option value="">Menurut tanda: negatif = Keluar</option>
                <option value="Masuk">Semua baris Masuk</option>
                <option value="Keluar">Semua baris Keluar</option>
              </select>
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="tabel-dokumen">
              <thead><tr>{p.header.map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>{p.contoh.map((c, i) => <tr key={i}>{p.header.map((h) => <td key={h}>{String(c[h] ?? "")}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={sibuk} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Impor</button>
            <button type="button" onClick={() => setAntre((a) => a.slice(1))} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Lewati berkas ini</button>
          </div>
        </form>
      )}

      {hasil.length > 0 && (
        <ul className="space-y-2">
          {hasil.map((h, i) => (
            <li key={i} className={`rounded-xl px-4 py-3 text-sm ${h.ok ? "bg-good-soft text-emerald-800" : "bg-bad-soft text-red-800"}`}>
              <div className="font-semibold">{h.pesan}</div>
              {h.rincian && h.rincian.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs">{h.rincian.map((r, j) => <li key={j}>{r}</li>)}</ul>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";
import { angkaInput, parseAngka, rupiah } from "@/lib/format";
import { useLini } from "@/components/LiniContext";

type Akun = { kode: string; nama: string };
export type BarisForm = { akunKode: string; debit: string; kredit: string; keterangan: string };
export type DataJurnalUmum = { id: string; aturanId?: string; companyId: string; tanggal: string; uraian: string; alasan: string; baris: BarisForm[] };
const kol = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";
const KOSONG_BARIS: BarisForm = { akunKode: "", debit: "", kredit: "", keterangan: "" };

function Modalnya({ awal, id, pilihLini, onTutup }: { awal: DataJurnalUmum; id: string | null; pilihLini: boolean; onTutup: () => void }) {
  const router = useRouter();
  const [f, setF] = useState(awal);
  const [akun, setAkun] = useState<Akun[]>([]);
  const { daftar } = useLini();
  const [aturan, setAturan] = useState<{ id: string; nama: string }[]>([]);
  useEffect(() => { fetch("/api/alokasi").then((r) => r.json()).then((d) => setAturan(Array.isArray(d) ? d : [])).catch(() => setAturan([])); }, []);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  useEffect(() => { fetch("/api/akun").then((r) => r.json()).then(setAkun).catch(() => setAkun([])); }, []);

  const ubahBaris = (i: number, k: keyof BarisForm, v: string) => setF((x) => ({ ...x, baris: x.baris.map((b, j) => (j === i ? { ...b, [k]: v, ...(k === "debit" && v ? { kredit: "" } : {}), ...(k === "kredit" && v ? { debit: "" } : {}) } : b)) }));
  const angka = (v: string) => { const n = v.trim() ? parseAngka(v) : 0; return Number.isFinite(n) ? n : 0; };
  const d = f.baris.reduce((t, b) => t + angka(b.debit), 0), k = f.baris.reduce((t, b) => t + angka(b.kredit), 0);
  const selisih = Math.round((d - k) * 100) / 100;

  async function simpan() {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(id ? `/api/jurnal-umum/${id}` : "/api/jurnal-umum", { method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const j = (await res.json().catch(() => ({}))) as { error?: string; peringatan?: string };
      if (!res.ok) { setGalat(j.error ?? "Gagal menyimpan."); return; }
      if (j.peringatan) alert(j.peringatan);
      router.refresh(); onTutup();
    } catch { setGalat("Server tidak dapat dihubungi."); } finally { setSibuk(false); }
  }

  return (
    <Modal judul={id ? "Ubah entri Jurnal Umum" : "Tambah entri Jurnal Umum"} onTutup={onTutup} lebar="max-w-4xl">
      <div className="grid gap-4 sm:grid-cols-3">
        {pilihLini ? (
          <label className="text-sm font-semibold">Lini usaha
            <select className={`${kol} mt-1.5 font-normal`} value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })} disabled={!!id}>
              {daftar.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
            </select>
          </label>
        ) : <div />}
        {aturan.length > 0 ? (
          <label className="order-last text-sm font-semibold sm:col-span-3">Aturan alokasi <span className="font-normal text-ink-soft">(boleh kosong: pendapatan dan beban pada entri ini dibagi ke lini penerima)</span>
            <select className={`${kol} mt-1.5 font-normal`} value={f.aturanId ?? ""} onChange={(e) => setF({ ...f, aturanId: e.target.value })}>
              <option value="">(tidak dibagi)</option>{aturan.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}
            </select>
          </label>
        ) : null}
        <label className="text-sm font-semibold">Tanggal
          <input className={`${kol} mt-1.5 font-normal`} type="date" value={f.tanggal} onChange={(e) => setF({ ...f, tanggal: e.target.value })} />
        </label>
        <div />
        <label className="text-sm font-semibold sm:col-span-3">Nama transaksi
          <input className={`${kol} mt-1.5 font-normal`} value={f.uraian} maxLength={190} placeholder="mis. Akrual gaji Desember" onChange={(e) => setF({ ...f, uraian: e.target.value })} />
        </label>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="bg-netral-soft text-left text-xs uppercase tracking-wide text-ink-soft"><th className="px-3 py-2">Akun</th><th className="w-[150px] px-3 py-2 text-right">Debit</th><th className="w-[150px] px-3 py-2 text-right">Kredit</th><th className="w-[1%]"></th></tr></thead>
          <tbody>
            {f.baris.map((b, i) => (
              <tr key={i} className="border-t border-line/70">
                <td className="px-3 py-2">
                  <select className={kol} value={b.akunKode} onChange={(e) => ubahBaris(i, "akunKode", e.target.value)}>
                    <option value="">(pilih akun)</option>{akun.map((a) => <option key={a.kode} value={a.kode}>{a.kode} {a.nama}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2"><input className={`${kol} text-right tabular-nums`} inputMode="decimal" value={b.debit} onChange={(e) => ubahBaris(i, "debit", e.target.value)} /></td>
                <td className="px-3 py-2"><input className={`${kol} text-right tabular-nums`} inputMode="decimal" value={b.kredit} onChange={(e) => ubahBaris(i, "kredit", e.target.value)} /></td>
                <td className="px-2"><button type="button" className="rounded-lg p-1.5 text-ink-soft hover:text-red-600 disabled:opacity-30" title="Hapus baris" disabled={f.baris.length <= 2} onClick={() => setF((x) => ({ ...x, baris: x.baris.filter((_, j) => j !== i) }))}><Ikon nama="silang" className="h-4 w-4" /></button></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-line bg-netral-soft/60 font-semibold">
              <td className="px-3 py-2"><button type="button" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline" onClick={() => setF((x) => ({ ...x, baris: [...x.baris, { ...KOSONG_BARIS }] }))}><Ikon nama="tambah" className="h-4 w-4" /> Tambah baris</button></td>
              <td className="px-3 py-2 text-right tabular-nums">{rupiah(d)}</td><td className="px-3 py-2 text-right tabular-nums">{rupiah(k)}</td><td></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className={`mt-2 text-sm font-semibold ${selisih === 0 && d > 0 ? "text-emerald-700" : "text-amber-700"}`}>{selisih === 0 && d > 0 ? "Seimbang (debit = kredit)." : d === 0 && k === 0 ? "Isi debit dan kredit; totalnya harus sama." : `Belum seimbang: selisih ${rupiah(Math.abs(selisih))}.`}</p>

      <label className="mt-4 block text-sm font-semibold">Alasan <span className="font-normal text-ink-soft">(wajib, jejak audit)</span>
        <input className={`${kol} mt-1.5 font-normal`} value={f.alasan} onChange={(e) => setF({ ...f, alasan: e.target.value })} />
      </label>
      <p className="mt-2 text-xs text-ink-soft">Untuk hal di luar pemasukan, pengeluaran, dan pindah akun hasil impor. Jangan mencatat ulang transaksi yang sudah ada di daftar otomatis. Jurnal terbentuk setelah Sinkron.</p>
      {galat && <div role="alert" className="mt-3 rounded-lg bg-bad-soft px-3 py-2 text-sm text-red-700">{galat}</div>}
      <div className="mt-5 flex justify-end gap-2">
        <TombolBatal onClick={onTutup} />
        <TombolSimpan disabled={sibuk} onClick={() => void simpan()} />
      </div>
    </Modal>
  );
}

export function TambahJurnalUmum({ tanggalAwal, liniAwal }: { tanggalAwal: string; liniAwal: string }) {
  const [buka, setBuka] = useState(false);
  const { utamaId } = useLini();
  return (
    <>
      <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white shadow-sm hover:bg-brand-hover" title="Tambah entri Jurnal Umum" aria-label="Tambah entri Jurnal Umum" onClick={() => setBuka(true)}><Ikon nama="tambah" className="h-5 w-5" /></button>
      {buka && <Modalnya id={null} pilihLini={!liniAwal} onTutup={() => setBuka(false)} awal={{ id: "", companyId: liniAwal || utamaId, tanggal: tanggalAwal, uraian: "", alasan: "", baris: [{ ...KOSONG_BARIS }, { ...KOSONG_BARIS }] }} />}
    </>
  );
}

export function AksiJurnalUmum({ data }: { data: DataJurnalUmum }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  async function hapus() {
    if (!confirm(`Hapus entri "${data.uraian}"? Jurnalnya ikut hilang setelah Sinkron.`)) return;
    setSibuk(true);
    try {
      const res = await fetch(`/api/jurnal-umum/${data.id}`, { method: "DELETE" });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) router.refresh(); else alert(j.error ?? "Gagal menghapus.");
    } catch { alert("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }
  const t = "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition-colors disabled:opacity-40";
  return (
    <>
      <button className={`${t} mr-2 hover:border-brand hover:text-brand`} title="Ubah" aria-label="Ubah entri" disabled={sibuk} onClick={() => setBuka(true)}><Ikon nama="pensil" className="h-4 w-4" /></button>
      <button className={`${t} hover:border-red-400 hover:text-red-600`} title="Hapus" aria-label="Hapus entri" disabled={sibuk} onClick={() => void hapus()}><Ikon nama="sampah" className="h-4 w-4" /></button>
      {buka && <Modalnya id={data.id} pilihLini={false} onTutup={() => setBuka(false)} awal={{ ...data, baris: data.baris.map((b) => ({ ...b, debit: b.debit ? angkaInput(Number(b.debit)) : "", kredit: b.kredit ? angkaInput(Number(b.kredit)) : "" })) }} />}
    </>
  );
}

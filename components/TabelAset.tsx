"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { BULAN_PENCATATAN, labelBulan } from "@/lib/periode";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";
import { angkaInput, parseAngka, rpBulat, rupiah } from "@/lib/format";

export type BarisAset = {
  id: string; nama: string; kode: string; kategori: string; lokasi: string; catatan: string;
  tanggal: string; tanggalTeks: string; tanggalMs: number; harga: number; umur: number; residu: number; otomatis: boolean; metode: "GARIS_LURUS" | "SALDO_MENURUN" | "TANPA_SUSUT";
  perBulan: number; akumulasi: number; nilaiBuku: number; status: "BELUM" | "AKTIF" | "HABIS";
  companyId: string; akunLawan: string; lini?: string;
};
type Kunci = "nama" | "tanggalMs" | "harga" | "umur" | "perBulan" | "akumulasi" | "nilaiBuku" | "status";
const KOLOM: { k: Kunci; label: string; kanan?: boolean }[] = [
  { k: "nama", label: "Aset" }, { k: "tanggalMs", label: "Tgl pembelian" }, { k: "harga", label: "Harga", kanan: true }, { k: "umur", label: "Umur", kanan: true },
  { k: "perBulan", label: "Susut / bulan", kanan: true }, { k: "akumulasi", label: "Akumulasi", kanan: true }, { k: "nilaiBuku", label: "Nilai buku", kanan: true }, { k: "status", label: "Status" },
];
const STATUS = { BELUM: ["Belum disusutkan", "text-ink-soft"], AKTIF: ["Aktif", "text-emerald-600"], HABIS: ["Habis disusutkan", "text-amber-600"] } as const;
const kotak = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand disabled:bg-netral-soft disabled:text-ink-soft";
const KOSONG = { id: "", nama: "", kode: "", kategori: "", lokasi: "", tanggal: "", harga: "", umurBulan: "60", nilaiResidu: "", catatan: "", otomatis: false, metode: "GARIS_LURUS" as string, companyId: "", akunLawan: "" };
type Form = typeof KOSONG;

function umurTeks(bln: number) { return bln % 12 === 0 ? `${bln} bln (${bln / 12} th)` : `${bln} bln`; }

export type OpsiKategori = { nama: string; umurBulan: number; metode: string };
const NAMA_METODE: Record<string, string> = { GARIS_LURUS: "Garis lurus", SALDO_MENURUN: "Saldo menurun", TANPA_SUSUT: "Tanpa penyusutan" };

export type OpsiLini = { id: string; nama: string; akunKas: string };

export default function TabelAset({ baris, kategori = [], lini, liniAwal }: { baris: BarisAset[]; kategori?: OpsiKategori[]; lini: OpsiLini[]; liniAwal: string }) {
  const router = useRouter();
  const [akun, setAkun] = useState<{ kode: string; nama: string }[]>([]);
  useEffect(() => { fetch("/api/akun").then((r) => r.json()).then((d) => setAkun(Array.isArray(d) ? d : [])).catch(() => setAkun([])); }, []);
  const [cari, setCari] = useState("");
  const [urut, setUrut] = useState<{ k: Kunci; naik: boolean } | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    let d = q ? baris.filter((b) => `${b.nama} ${b.kode} ${b.kategori} ${b.lokasi}`.toLowerCase().includes(q)) : baris;
    if (urut) {
      const { k, naik } = urut;
      d = [...d].sort((a, b) => {
        const x = a[k], y = b[k];
        const r = typeof x === "string" ? x.localeCompare(y as string, "id") : (x as number) - (y as number);
        return naik ? r : -r;
      });
    }
    return d;
  }, [baris, cari, urut]);
  const klik = (k: Kunci) => setUrut((u) => (u?.k === k ? (u.naik ? { k, naik: false } : null) : { k, naik: true }));

  function bukaBaru() {
    const l = lini.find((x) => x.id === liniAwal) ?? lini[0];
    setForm({ ...KOSONG, companyId: l?.id ?? "", akunLawan: l?.akunKas ?? "" }); setGalat(null); setInfo(null);
  }
  function bukaUbah(b: BarisAset) {
    setForm({ id: b.id, nama: b.nama, kode: b.kode, kategori: b.kategori, lokasi: b.lokasi, tanggal: b.tanggal, harga: angkaInput(b.harga), umurBulan: String(b.umur), nilaiResidu: b.residu ? angkaInput(b.residu) : "", catatan: b.catatan, otomatis: b.otomatis, metode: b.metode, companyId: b.companyId, akunLawan: b.akunLawan });
    setGalat(null); setInfo(null);
  }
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
    const baru = !form.id;
    if (await kirim(baru ? "/api/aset" : `/api/aset/${form.id}`, baru ? "POST" : "PATCH", form)) {
      setInfo(`${baru ? "Aset ditambahkan" : "Perubahan disimpan"}. Klik Sinkron di Laporan Keuangan agar penyusutan di laporan ikut berubah.`);
      setForm(null);
    }
  }
  async function hapus(b: BarisAset) {
    if (!confirm(`Hapus aset "${b.nama}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    setInfo(null);
    if (await kirim(`/api/aset/${b.id}`, "DELETE")) setInfo(`Aset "${b.nama}" dihapus. Klik Sinkron di Laporan Keuangan agar penyusutan di laporan ikut berubah.`);
  }

  // Pratinjau penyusutan di formulir
  const harga = form ? parseAngka(form.harga) : NaN, residu = form && form.nilaiResidu.trim() ? parseAngka(form.nilaiResidu) : 0, umur = form ? Number(form.umurBulan) : NaN;
  const pratinjau = form?.metode === "TANPA_SUSUT" ? 0 : Number.isFinite(harga) && Number.isFinite(residu) && Number.isInteger(umur) && umur > 0
    ? form?.metode === "SALDO_MENURUN" ? harga - harga * (1 - Math.min(2 / umur, 1)) : Math.max(0, harga - residu) / umur : null;
  const set = (k: keyof Form, v: string) => setForm((f) => (f ? { ...f, [k]: v } : f));
  // Memilih kategori mengisi umur dan metode bawaannya (boleh ditimpa per aset).
  function pilihKategori(nama: string) {
    const k = kategori.find((x) => x.nama === nama);
    setForm((f) => (f ? { ...f, kategori: nama, ...(k ? { umurBulan: String(k.umurBulan), metode: k.metode } : {}) } : f));
  }
  const tombol = "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition-colors disabled:opacity-40";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input className="w-full max-w-xs rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand" placeholder="Cari nama, kode, kategori, lokasi…" value={cari} onChange={(e) => setCari(e.target.value)} />
        <div className="flex items-center gap-3">
          <span className="text-xs text-ink-soft">{tampil.length} dari {baris.length} aset</span>
          <button className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50" disabled={sibuk} onClick={bukaBaru}>
            <Ikon nama="tambah" className="h-4 w-4" /> Tambah aset
          </button>
        </div>
      </div>
      {galat && !form && <div role="alert" className="mb-3 rounded-lg bg-bad-soft px-4 py-2.5 text-sm text-red-700">{galat}</div>}
      {info && !galat && <div className="mb-3 rounded-lg bg-good-soft px-4 py-2.5 text-sm text-emerald-800">{info}</div>}

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[1150px] border-collapse text-sm">
          <thead>
            <tr className="bg-netral-soft text-xs uppercase tracking-wide text-ink-soft">
              {KOLOM.map((c) => (
                <th key={c.k} className={`border-b border-line px-4 py-3 font-bold ${c.kanan ? "text-right" : "text-left"}`} aria-sort={urut?.k === c.k ? (urut.naik ? "ascending" : "descending") : "none"}>
                  <button className={`inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-ink ${urut?.k === c.k ? "text-brand" : ""}`} onClick={() => klik(c.k)}>
                    {c.label}<Ikon nama="urut" className={`h-3.5 w-3.5 ${urut?.k === c.k ? "" : "opacity-50"}`} />
                  </button>
                </th>
              ))}
              <th className="w-[1%] border-b border-line px-4 py-3 text-right font-bold">Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((b) => (
              <tr key={b.id} className="border-b border-line/70 align-middle last:border-0 hover:bg-canvas/60">
                <td className="max-w-[320px] px-4 py-3">
                  <div className="font-semibold leading-snug">{b.nama}</div>
                  <div className="mt-0.5 text-xs leading-snug text-ink-soft">
                    {[b.lini, b.kode, b.kategori, b.lokasi, b.metode !== "GARIS_LURUS" ? NAMA_METODE[b.metode] : ""].filter(Boolean).join(" · ") || "-"}
                    {b.otomatis && <span className="ml-1.5 rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand">dari transaksi</span>}
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">{b.tanggalTeks}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{rpBulat(b.harga)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{umurTeks(b.umur)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{rupiah(b.perBulan)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{b.akumulasi > 0 ? rupiah(b.akumulasi) : <span className="text-ink-soft">-</span>}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">{rupiah(b.nilaiBuku)}</td>
                <td className={`whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide ${STATUS[b.status][1]}`}>{STATUS[b.status][0]}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <button className={`${tombol} mr-2 hover:border-brand hover:text-brand`} title="Ubah" aria-label={`Ubah ${b.nama}`} disabled={sibuk} onClick={() => bukaUbah(b)}><Ikon nama="pensil" className="h-4 w-4" /></button>
                  <button className={`${tombol} hover:border-red-400 hover:text-red-600`} title={b.otomatis ? "Aset dari transaksi tidak bisa dihapus di sini" : "Hapus"} aria-label={`Hapus ${b.nama}`} disabled={sibuk} onClick={() => void hapus(b)}><Ikon nama="sampah" className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tampil.length === 0 && <p className="py-8 text-center text-sm text-ink-soft">Tidak ada aset yang cocok.</p>}
      </div>

      {form && (
        <Modal judul={form.id ? `Ubah aset${form.otomatis ? " (dari transaksi)" : ""}` : "Tambah aset"} onTutup={() => setForm(null)}>
          {form.otomatis && <p className="mb-4 rounded-lg bg-brand-soft px-3 py-2 text-xs text-brand">Nama, tanggal, dan harga mengikuti transaksi pengeluaran asalnya, jadi tidak bisa diubah di sini.</p>}
          {!form.id && <p className="mb-4 rounded-lg bg-netral-soft px-3 py-2 text-xs text-ink-soft">Dibeli <b>sebelum {labelBulan(BULAN_PENCATATAN[0])}</b>: hanya masuk daftar (nilainya dari saldo awal). Dibeli <b>sejak {labelBulan(BULAN_PENCATATAN[0])}</b>: pembeliannya ikut dicatat di Jurnal Umum. Jangan isi bila pembayarannya sudah ada sebagai transaksi pengeluaran (akan dobel).</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold sm:col-span-2">Nama aset
              <input className={`${kotak} mt-1.5 font-normal`} value={form.nama} disabled={form.otomatis} autoFocus onChange={(e) => set("nama", e.target.value)} />
            </label>
            {!form.id && !liniAwal && (
              <label className="text-sm font-semibold sm:col-span-2">Lini usaha
                <select className={`${kotak} mt-1.5 font-normal`} value={form.companyId} onChange={(e) => { const l = lini.find((x) => x.id === e.target.value); setForm((f) => (f ? { ...f, companyId: e.target.value, akunLawan: l?.akunKas ?? f.akunLawan } : f)); }}>
                  {lini.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}
                </select>
              </label>
            )}
            {!form.otomatis && form.tanggal.slice(0, 7) >= BULAN_PENCATATAN[0] && (
              <label className="text-sm font-semibold sm:col-span-2">Dibayar dari / lawan <span className="font-normal text-ink-soft">(kas, bank, atau utang)</span>
                <select className={`${kotak} mt-1.5 font-normal`} value={form.akunLawan} onChange={(e) => set("akunLawan", e.target.value)}>
                  <option value="">(pilih akun)</option>{akun.map((a) => <option key={a.kode} value={a.kode}>{a.kode} {a.nama}</option>)}
                </select>
              </label>
            )}
            <label className="text-sm font-semibold">Kode aset
              <input className={`${kotak} mt-1.5 font-normal`} value={form.kode} placeholder="mis. A1M-01" onChange={(e) => set("kode", e.target.value)} />
            </label>
            <label className="text-sm font-semibold">Kategori
              <input className={`${kotak} mt-1.5 font-normal`} list="daftar-kategori-aset" value={form.kategori} onChange={(e) => pilihKategori(e.target.value)} />
              <datalist id="daftar-kategori-aset">{kategori.map((k) => <option key={k.nama} value={k.nama} />)}</datalist>
            </label>
            <label className="text-sm font-semibold">Metode penyusutan
              <select className={`${kotak} mt-1.5 font-normal`} value={form.metode} onChange={(e) => set("metode", e.target.value)}>
                {Object.entries(NAMA_METODE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">Lokasi
              <input className={`${kotak} mt-1.5 font-normal`} value={form.lokasi} placeholder="mis. Gudang A" onChange={(e) => set("lokasi", e.target.value)} />
            </label>
            <label className="text-sm font-semibold">Tanggal pembelian
              <input className={`${kotak} mt-1.5 font-normal`} type="date" value={form.tanggal} disabled={form.otomatis} onChange={(e) => set("tanggal", e.target.value)} />
            </label>
            <label className="text-sm font-semibold">Harga perolehan
              <input className={`${kotak} mt-1.5 text-right font-normal tabular-nums`} inputMode="decimal" value={form.harga} disabled={form.otomatis} onChange={(e) => set("harga", e.target.value)} />
            </label>
            <label className="text-sm font-semibold">Umur (bulan)
              <input className={`${kotak} mt-1.5 text-right font-normal tabular-nums`} inputMode="numeric" value={form.umurBulan} onChange={(e) => set("umurBulan", e.target.value)} />
              {Number.isInteger(umur) && umur > 0 && <span className="mt-1 block text-xs font-normal text-ink-soft">= {umurTeks(umur)}</span>}
            </label>
            <label className="text-sm font-semibold">Nilai residu <span className="font-normal text-ink-soft">(boleh kosong)</span>
              <input className={`${kotak} mt-1.5 text-right font-normal tabular-nums`} inputMode="decimal" value={form.nilaiResidu} onChange={(e) => set("nilaiResidu", e.target.value)} />
            </label>
            <label className="text-sm font-semibold sm:col-span-2">Catatan
              <input className={`${kotak} mt-1.5 font-normal`} value={form.catatan} onChange={(e) => set("catatan", e.target.value)} />
            </label>
          </div>
          <div className="mt-4 rounded-lg bg-netral-soft px-4 py-2.5 text-sm">
            {form.metode === "SALDO_MENURUN" ? "Penyusutan bulan pertama (saldo menurun)" : form.metode === "TANPA_SUSUT" ? "Tanpa penyusutan (mis. tanah)" : "Penyusutan garis lurus"}: <b>{pratinjau === null ? "-" : `Rp ${rupiah(pratinjau)} per bulan`}</b>
            <span className="text-xs text-ink-soft">{form.metode === "SALDO_MENURUN" ? " = nilai buku × 2 ÷ umur, turun tiap bulan sampai residu" : form.metode === "TANPA_SUSUT" ? "" : " = (harga − residu) ÷ umur"}</span>
            {form.id && form.metode !== "GARIS_LURUS" && <span className="mt-1 block text-xs text-ink-soft">Mengubah metode hanya berlaku ke depan (PSAK 25): bulan yang sudah dikunci menolak perubahan.</span>}
          </div>
          {galat && <div role="alert" className="mt-4 rounded-lg bg-bad-soft px-3 py-2 text-sm text-red-700">{galat}</div>}
          <div className="mt-5 flex justify-end gap-2">
            <TombolBatal onClick={() => setForm(null)} />
            <TombolSimpan disabled={sibuk} onClick={() => void simpan()} />
          </div>
        </Modal>
      )}
    </div>
  );
}

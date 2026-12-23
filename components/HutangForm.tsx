"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";
import { angkaInput } from "@/lib/format";
import { useAkun } from "@/components/AkunContext";
import { useLini } from "@/components/LiniContext";

export type DataHutangForm = { companyId: string; id: string; jenis: "PINJAMAN" | "PEMBAYARAN"; tanggal: string; pihak: string; uraian: string; jumlah: number; akunLawan: string; jatuhTempo: string; catatan: string };
type Isian = { companyId: string; jenis: string; tanggal: string; pihak: string; uraian: string; jumlah: string; akunLawan: string; jatuhTempo: string; catatan: string };

const KOSONG: Isian = { companyId: "", jenis: "PINJAMAN", tanggal: "", pihak: "", uraian: "", jumlah: "", akunLawan: "", jatuhTempo: "", catatan: "" };
const kol = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";

function ModalHutang({ id, awal, onTutup, pilihLini = false }: { id: string | null; awal: Isian; onTutup: () => void; pilihLini?: boolean }) {
  const router = useRouter();
  const [f, setF] = useState<Isian>(awal);
  const akun = useAkun();
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const set = (k: keyof Isian, v: string) => setF((x) => ({ ...x, [k]: v }));
  const { daftar } = useLini();
  const lini = daftar.filter((c) => c.fiturHutang);
  const akunUtang = daftar.find((c) => c.id === f.companyId)?.akunUtang ?? "";

  async function simpan() {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(id ? `/api/hutang/${id}` : "/api/hutang", { method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setGalat(j.error ?? "Gagal menyimpan."); return; }
      router.refresh();
      onTutup();
    } catch { setGalat("Server tidak dapat dihubungi."); }
    finally { setSibuk(false); }
  }

  const pinjam = f.jenis === "PINJAMAN";
  return (
    <Modal judul={id ? "Ubah catatan hutang" : "Tambah catatan hutang manual"} onTutup={onTutup}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Jenis
          <select className={`${kol} mt-1.5 font-normal`} value={f.jenis} onChange={(e) => set("jenis", e.target.value)}>
            <option value="PINJAMAN">Pinjaman diterima (hutang bertambah)</option>
            <option value="PEMBAYARAN">Pembayaran hutang (hutang berkurang)</option>
          </select>
        </label>
        <label className="text-sm font-semibold">Tanggal
          <input className={`${kol} mt-1.5 font-normal`} type="date" value={f.tanggal} onChange={(e) => set("tanggal", e.target.value)} />
        </label>
        <label className="text-sm font-semibold">{pinjam ? "Pemberi pinjaman (kreditur)" : "Dibayarkan kepada (kreditur)"}
          <input className={`${kol} mt-1.5 font-normal`} value={f.pihak} maxLength={150} autoFocus onChange={(e) => set("pihak", e.target.value)} />
        </label>
        <label className="text-sm font-semibold">Jumlah
          <input className={`${kol} mt-1.5 text-right font-normal tabular-nums`} inputMode="decimal" value={f.jumlah} onChange={(e) => set("jumlah", e.target.value)} />
        </label>
        {pilihLini && (
          <label className="text-sm font-semibold sm:col-span-2">Lini usaha
            <select className={`${kol} mt-1.5 font-normal`} value={f.companyId} onChange={(e) => setF((x) => ({ ...x, companyId: e.target.value, akunLawan: daftar.find((c) => c.id === e.target.value)?.akunKas ?? x.akunLawan }))}>
              {lini.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
            </select>
          </label>
        )}
        <label className="text-sm font-semibold sm:col-span-2">Uraian
          <input className={`${kol} mt-1.5 font-normal`} value={f.uraian} maxLength={150} placeholder={pinjam ? "mis. Pinjaman modal kerja" : "mis. Cicilan pinjaman bulan Desember"} onChange={(e) => set("uraian", e.target.value)} />
        </label>
        <label className="text-sm font-semibold">Akun lawan <span className="font-normal text-ink-soft">({pinjam ? "tempat uang pinjaman masuk" : "sumber uang pembayaran"})</span>
          <select className={`${kol} mt-1.5 font-normal`} value={f.akunLawan} onChange={(e) => set("akunLawan", e.target.value)}>
            {akun.filter((a) => a.kode !== akunUtang).map((a) => <option key={a.kode} value={a.kode}>{a.kode} {a.nama}</option>)}
            {f.akunLawan && !akun.some((a) => a.kode === f.akunLawan && a.kode !== akunUtang) && <option value={f.akunLawan}>{f.akunLawan}</option>}
          </select>
        </label>
        <label className="text-sm font-semibold">Jatuh tempo <span className="font-normal text-ink-soft">(boleh kosong)</span>
          <input className={`${kol} mt-1.5 font-normal`} type="date" value={f.jatuhTempo} onChange={(e) => set("jatuhTempo", e.target.value)} />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">Catatan <span className="font-normal text-ink-soft">(boleh kosong)</span>
          <input className={`${kol} mt-1.5 font-normal`} value={f.catatan} onChange={(e) => set("catatan", e.target.value)} />
        </label>
      </div>
      <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200">
        Catatan manual <b>langsung dijurnal</b>: {pinjam ? `Debit akun lawan, Kredit ${akunUtang} utang pinjaman` : `Debit ${akunUtang} utang pinjaman, Kredit akun lawan`}.
        Jangan isi bila uang masuk/keluarnya sudah ada di menu Jurnal Umum (akan tercatat dua kali); untuk itu cukup tambahkan kata kunci agar dikenali otomatis. Berlaku di laporan setelah klik Sinkron.
      </p>
      {galat && <div role="alert" className="mt-4 rounded-lg bg-bad-soft px-3 py-2 text-sm text-red-700">{galat}</div>}
      <div className="mt-5 flex justify-end gap-2">
        <TombolBatal onClick={onTutup} />
        <TombolSimpan disabled={sibuk} onClick={() => void simpan()} />
      </div>
    </Modal>
  );
}

/** Ikon + (tambah catatan hutang manual). */
export function TambahHutang({ tanggalAwal, liniAwal }: { tanggalAwal: string; liniAwal: string }) {
  const [buka, setBuka] = useState(false);
  const { daftar, utamaId } = useLini();
  const awalLini = liniAwal || utamaId;
  return (
    <>
      <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white shadow-sm hover:bg-brand-hover" title="Tambah catatan hutang manual" aria-label="Tambah catatan hutang manual" onClick={() => setBuka(true)}>
        <Ikon nama="tambah" className="h-5 w-5" />
      </button>
      {buka && <ModalHutang id={null} awal={{ ...KOSONG, tanggal: tanggalAwal, companyId: awalLini, akunLawan: daftar.find((c) => c.id === awalLini)?.akunKas ?? "" }} pilihLini={!liniAwal} onTutup={() => setBuka(false)} />}
    </>
  );
}

/** Ubah / hapus satu catatan manual. */
export function AksiHutang({ data }: { data: DataHutangForm }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  async function hapus() {
    if (!confirm(`Hapus catatan hutang "${data.uraian}"? Jurnalnya ikut hilang setelah Sinkron.`)) return;
    setSibuk(true);
    try {
      const res = await fetch(`/api/hutang/${data.id}`, { method: "DELETE" });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) router.refresh(); else alert(j.error ?? "Gagal menghapus.");
    } catch { alert("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }
  const t = "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition-colors disabled:opacity-40";
  return (
    <>
      <button className={`${t} mr-2 hover:border-brand hover:text-brand`} title="Ubah" aria-label="Ubah catatan hutang" disabled={sibuk} onClick={() => setBuka(true)}><Ikon nama="pensil" className="h-4 w-4" /></button>
      <button className={`${t} hover:border-red-400 hover:text-red-600`} title="Hapus" aria-label="Hapus catatan hutang" disabled={sibuk} onClick={() => void hapus()}><Ikon nama="sampah" className="h-4 w-4" /></button>
      {buka && <ModalHutang id={data.id} awal={{ companyId: data.companyId, jenis: data.jenis, tanggal: data.tanggal, pihak: data.pihak, uraian: data.uraian, jumlah: angkaInput(data.jumlah), akunLawan: data.akunLawan, jatuhTempo: data.jatuhTempo, catatan: data.catatan }} onTutup={() => setBuka(false)} />}
    </>
  );
}

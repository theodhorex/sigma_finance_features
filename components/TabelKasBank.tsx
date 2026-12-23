"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";
import { angkaInput, parseAngka, rupiah } from "@/lib/format";
import { labelBulan } from "@/lib/periode";

export type KolomBank = { id: string; nama: string };
export type Otomatis = Record<string, { kas: number; dana: number } | null>;
const kunci = (bulan: string, id: string) => `${bulan}|${id}`;
const kotak = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";

export default function TabelKasBank({ namaLini, kolom, nilai, bulan, wajib, otomatis, terkunci }: {
  namaLini: string; kolom: KolomBank[]; nilai: Record<string, number>; bulan: string[]; wajib: string[]; otomatis: Otomatis; terkunci: string[];
}) {
  const router = useRouter();
  const awal = useMemo(() => Object.fromEntries(Object.entries(nilai).map(([k, v]) => [k, angkaInput(v)])) as Record<string, string>, [nilai]);
  const [isi, setIsi] = useState<Record<string, string>>(awal);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [form, setForm] = useState<{ id: string | null; nama: string } | null>(null);

  // Muat ulang isian bila data server berubah (setelah simpan / tambah kolom).
  const [versi, setVersi] = useState(awal);
  if (versi !== awal) { setVersi(awal); setIsi(awal); }

  const berubah = bulan.flatMap((b) => kolom.map((k) => kunci(b, k.id))).filter((x) => (isi[x] ?? "") !== (awal[x] ?? ""));
  // Total = bank yang terisi + Kas + dana di rekening lain (otomatis) bulan itu.
  const total = (b: string) => {
    const v = kolom.map((k) => parseAngka(isi[kunci(b, k.id)] ?? "")).filter((n) => Number.isFinite(n));
    const o = otomatis[b];
    if (o) v.push(o.kas, o.dana);
    return v.length ? v.reduce((t, n) => t + n, 0) : null;
  };

  async function kirim(url: string, metode: "POST" | "PATCH" | "DELETE", body?: object): Promise<boolean> {
    setSibuk(true); setGalat(null); setInfo(null);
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
    const isian = berubah.map((x) => { const [b, id] = x.split("|"); return { bulan: b, kasBankId: id, saldo: (isi[x] ?? "").trim() || null }; });
    if (await kirim("/api/kas-bank", "POST", { isian })) setInfo(`${isian.length} sel disimpan.`);
  }
  async function simpanKolom() {
    if (!form) return;
    const ok = await kirim(form.id ? `/api/kas-bank/bank/${form.id}` : "/api/kas-bank/bank", form.id ? "PATCH" : "POST", { nama: form.nama });
    if (ok) { setInfo(form.id ? "Kolom diubah." : `Kolom "${form.nama}" ditambahkan.`); setForm(null); }
  }
  async function hapusKolom(k: KolomBank) {
    if (!confirm(`Hapus kolom "${k.nama}" beserta SEMUA saldonya? Tindakan ini tidak bisa dibatalkan.`)) return;
    if (await kirim(`/api/kas-bank/bank/${k.id}`, "DELETE")) setInfo(`Kolom "${k.nama}" dihapus.`);
  }

  const tombolKecil = "inline-flex h-6 w-6 items-center justify-center rounded-md text-ink-soft hover:bg-canvas hover:text-ink";
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-ink-soft">
          {berubah.length > 0 ? <span className="font-semibold text-amber-700">{berubah.length} sel belum disimpan</span> : "Klik sel untuk mengisi saldo, lalu klik Simpan."}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-brand disabled:opacity-50" disabled={sibuk} onClick={() => setForm({ id: null, nama: "" })}>
            <Ikon nama="tambah" className="h-4 w-4" /> Tambah bank
          </button>
          {berubah.length > 0 && (
            <TombolBatal judul="Batalkan isian" disabled={sibuk} onClick={() => setIsi(awal)} />
          )}
          <TombolSimpan disabled={sibuk || berubah.length === 0} onClick={() => void simpan()} />
        </div>
      </div>

      {galat && <div role="alert" className="mb-3 rounded-lg bg-bad-soft px-4 py-2.5 text-sm text-red-700">{galat}</div>}
      {info && !galat && <div className="mb-3 rounded-lg bg-good-soft px-4 py-2.5 text-sm text-emerald-800">{info}</div>}

      <div className="overflow-x-auto">
        <table className="tabel-rapi w-full text-sm" style={{ minWidth: 800 + kolom.length * 190 }}>
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
              <th className="w-[170px]">No / Bulan</th>
              <th className="w-[190px] text-right">Total</th>
              {kolom.map((k) => (
                <th key={k.id} className="min-w-[190px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="normal-case tracking-normal"><span className="text-sm font-bold text-ink">{k.nama}</span><span className="ml-1.5 text-[10px] uppercase text-ink-soft">manual</span></span>
                    <span className="flex">
                      <button className={tombolKecil} title="Ubah kolom" aria-label={`Ubah ${k.nama}`} disabled={sibuk} onClick={() => setForm({ id: k.id, nama: k.nama })}><Ikon nama="pensil" className="h-3.5 w-3.5" /></button>
                      <button className={`${tombolKecil} hover:!text-red-600`} title="Hapus kolom" aria-label={`Hapus ${k.nama}`} disabled={sibuk} onClick={() => void hapusKolom(k)}><Ikon nama="sampah" className="h-3.5 w-3.5" /></button>
                    </span>
                  </div>
                </th>
              ))}
              <th className="min-w-[190px] bg-netral-soft/70">
                <span className="inline-flex items-center gap-1.5 normal-case tracking-normal"><Ikon nama="gembok" className="h-3.5 w-3.5 text-ink-soft" /><span className="text-sm font-bold text-ink">Kas</span><span className="text-[10px] uppercase text-ink-soft">otomatis</span></span>
              </th>
              <th className="min-w-[230px] bg-netral-soft/70">
                <span className="inline-flex items-center gap-1.5 normal-case tracking-normal"><Ikon nama="gembok" className="h-3.5 w-3.5 text-ink-soft" /><span className="text-sm font-bold text-ink">Dana {namaLini} di Rekening Lain</span><span className="text-[10px] uppercase text-ink-soft">otomatis</span></span>
              </th>
            </tr>
          </thead>
          <tbody>
            {bulan.map((b, i) => {
              const kunciBulan = terkunci.includes(b);
              const t = total(b);
              return (
                <tr key={b} className="border-b border-line/60">
                  <td className="whitespace-nowrap">
                    <span className="mr-2 inline-block w-5 text-right tabular-nums text-ink-soft">{i + 1}</span>
                    <span className="font-semibold">{labelBulan(b).split(" ")[0]}</span>
                    {kunciBulan && <span title="Periode terkunci" className="ml-2 inline-block align-middle text-ink-soft"><Ikon nama="gembok" className="h-3.5 w-3.5" /></span>}
                  </td>
                  <td className="text-right font-bold tabular-nums">{t === null ? <span className="font-normal text-ink-soft/60">-</span> : rupiah(t)}</td>
                  {kolom.map((k) => {
                    const x = kunci(b, k.id), kosong = (isi[x] ?? "").trim() === "", perlu = kosong && wajib.includes(b) && !kunciBulan;
                    const ubah = (isi[x] ?? "") !== (awal[x] ?? "");
                    return (
                      <td key={k.id} className={`!py-1.5 ${perlu ? "bg-amber-50" : ""}`}>
                        <input
                          className={`w-full rounded-lg border px-3 py-2 text-right tabular-nums outline-none focus:border-brand disabled:bg-netral-soft disabled:text-ink-soft ${ubah ? "border-amber-400 bg-amber-50" : "border-transparent hover:border-line"} ${perlu ? "placeholder:text-amber-600" : "placeholder:text-ink-soft/40"}`}
                          inputMode="decimal" placeholder={perlu ? "isi" : "-"} disabled={kunciBulan || sibuk}
                          value={isi[x] ?? ""} aria-label={`${k.nama} ${labelBulan(b)}`}
                          onChange={(e) => setIsi((d) => ({ ...d, [x]: e.target.value }))}
                          onBlur={() => { const n = parseAngka(isi[x] ?? ""); if (Number.isFinite(n)) setIsi((d) => ({ ...d, [x]: angkaInput(n) })); }}
                        />
                      </td>
                    );
                  })}
                  <td className="bg-netral-soft/40 text-right tabular-nums">{otomatis[b] ? rupiah(otomatis[b]!.kas) : <span className="text-ink-soft/50">-</span>}</td>
                  <td className="bg-netral-soft/40 text-right tabular-nums">{otomatis[b] ? (otomatis[b]!.dana ? rupiah(otomatis[b]!.dana) : <span className="text-ink-soft/50">-</span>) : <span className="text-ink-soft/50">-</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {wajib.length > 0 && <p className="mt-3 text-xs text-ink-soft"><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-amber-100 align-middle ring-1 ring-amber-300" />Sel kuning = bulan yang sudah berjurnal tetapi saldonya belum diisi.</p>}

      {form && (
        <Modal judul={form.id ? "Ubah kolom bank" : "Tambah bank"} onTutup={() => setForm(null)} lebar="max-w-md">
          <div className="space-y-4">
            <label className="block text-sm font-semibold">Nama
              <input className={`${kotak} mt-1.5 font-normal`} value={form.nama} maxLength={60} autoFocus placeholder="mis. BCA Operasional" onChange={(e) => setForm({ ...form, nama: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") void simpanKolom(); }} />
            </label>
            {galat && <div role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-red-700">{galat}</div>}
            <div className="flex justify-end gap-2">
              <TombolBatal onClick={() => setForm(null)} />
              <TombolSimpan disabled={sibuk} onClick={() => void simpanKolom()} />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

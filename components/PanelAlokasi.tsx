"use client";

// Pengaturan > Alokasi: satu mekanisme untuk semua yang dipakai bersama (kategori, sewa, aset, jurnal umum).
// Aturan baru atau perubahan WAJIB dipratinjau dulu sebelum tombol Simpan aktif.
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Pratinjau } from "@/lib/alokasi-data";

export type AturanUi = { id: string; nama: string; dasar: "PERSEN" | "PENDAPATAN"; mulai: string; aktif: boolean; porsi: { companyId: string; persen: number }[]; dipakai: number };
type Draf = { id: string | null; nama: string; dasar: "PERSEN" | "PENDAPATAN"; mulai: string; aktif: boolean; porsi: { companyId: string; persen: string }[] };

const kotak = "rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";
const tombol = "rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-brand disabled:opacity-50";
const utama = "rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50";
const rp = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const KOSONG: Draf = { id: null, nama: "", dasar: "PERSEN", mulai: "", aktif: true, porsi: [] };

export default function PanelAlokasi({ aturan, lini, bulan, kategori }: {
  aturan: AturanUi[]; lini: { id: string; nama: string }[]; bulan: string[]; kategori: { nama: string; arah: string }[];
}) {
  const router = useRouter();
  const [draf, setDraf] = useState<Draf | null>(null);
  const [lihat, setLihat] = useState<Pratinjau | null>(null);
  const [contoh, setContoh] = useState({ bulan: bulan[0] ?? "", kategori: "", nominal: "1000000" });
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const nama = (id: string) => lini.find((c) => c.id === id)?.nama ?? id;
  // Setiap perubahan isian membatalkan pratinjau, jadi yang disimpan selalu yang sudah dilihat.
  const ubah = (x: Partial<Draf>) => { setDraf((d) => (d ? { ...d, ...x } : d)); setLihat(null); setGalat(null); };
  const jumlah = draf?.porsi.reduce((t, x) => t + (Number(x.persen.replace(",", ".")) || 0), 0) ?? 0;

  async function kirim(url: string, metode: string, body?: unknown): Promise<unknown | null> {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(url, { method: metode, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setGalat(j.error ?? "Gagal."); return null; }
      return j;
    } catch { setGalat("Server tidak dapat dihubungi."); return null; }
    finally { setSibuk(false); }
  }
  async function pratinjau() {
    const [arah, kat] = contoh.kategori ? contoh.kategori.split("|") : ["", ""];
    const j = await kirim("/api/alokasi/pratinjau", "POST", { ...draf, bulan: contoh.bulan, arah, kategori: kat, nominal: contoh.nominal });
    setLihat(j as Pratinjau | null);
  }
  async function simpan() {
    if (!draf) return;
    if (await kirim(draf.id ? `/api/alokasi/${draf.id}` : "/api/alokasi", draf.id ? "PATCH" : "POST", draf)) { setDraf(null); setLihat(null); router.refresh(); }
  }
  async function hapus(a: AturanUi) {
    if (confirm(`Hapus aturan "${a.nama}"?`) && (await kirim(`/api/alokasi/${a.id}`, "DELETE"))) router.refresh();
  }
  const buka = (d: Draf) => { setDraf(d); setLihat(null); setGalat(null); };
  const centang = (id: string, on: boolean) => draf && ubah({ porsi: on ? [...draf.porsi, { companyId: id, persen: "" }] : draf.porsi.filter((x) => x.companyId !== id) });

  return (
    <div className="space-y-4">
      {aturan.length === 0 && !draf && <p className="rounded-lg bg-netral-soft px-4 py-3 text-sm text-ink-soft">Belum ada aturan. Buat satu bila ada biaya, pendapatan, sewa, atau aset yang dipakai lebih dari satu lini.</p>}
      {aturan.length > 0 && (
        <div className="overflow-x-auto">
          <table className="tabel-rapi w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft"><th>Nama</th><th>Penerima</th><th>Berlaku mulai</th><th>Dipakai</th><th>Aktif</th><th className="text-right">Tindakan</th></tr></thead>
            <tbody>
              {aturan.map((a) => (
                <tr key={a.id} className="border-b border-line/60">
                  <td className="font-semibold">{a.nama}</td>
                  <td>{a.porsi.map((x) => (a.dasar === "PERSEN" ? `${nama(x.companyId)} ${x.persen}%` : nama(x.companyId))).join(", ")}{a.dasar === "PENDAPATAN" ? " (porsi pendapatan)" : ""}</td>
                  <td>{a.mulai || "semua bulan"}</td>
                  <td>{a.dipakai}×</td>
                  <td>{a.aktif ? "Ya" : "Tidak"}</td>
                  <td className="whitespace-nowrap text-right">
                    <button className={`${tombol} mr-2 !px-3 !py-1`} onClick={() => buka({ ...a, porsi: a.porsi.map((x) => ({ companyId: x.companyId, persen: String(x.persen || "") })) })}>Ubah</button>
                    <button className={`${tombol} !px-3 !py-1`} onClick={() => void hapus(a)}>Hapus</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!draf && <button className={utama} onClick={() => buka(KOSONG)} disabled={lini.length < 2}>Tambah aturan</button>}
      {lini.length < 2 && <p className="text-xs text-ink-soft">Alokasi butuh minimal dua lini aktif.</p>}
      {galat && <div role="alert" className="rounded-lg bg-bad-soft px-4 py-2.5 text-sm text-red-700">{galat}</div>}

      {draf && (
        <div className="space-y-4 rounded-xl border border-line p-5">
          <div className="flex flex-wrap gap-4">
            <label className="text-sm font-semibold">Nama aturan<br /><input className={`${kotak} mt-1 font-normal`} value={draf.nama} maxLength={60} onChange={(e) => ubah({ nama: e.target.value })} placeholder="mis. Biaya kantor bersama" /></label>
            <label className="text-sm font-semibold">Dasar<br />
              <select className={`${kotak} mt-1 font-normal`} value={draf.dasar} onChange={(e) => ubah({ dasar: e.target.value as Draf["dasar"] })}><option value="PERSEN">Persen tetap</option><option value="PENDAPATAN">Porsi pendapatan bulan itu</option></select></label>
            <label className="text-sm font-semibold">Berlaku mulai<br />
              <select className={`${kotak} mt-1 font-normal`} value={draf.mulai} onChange={(e) => ubah({ mulai: e.target.value })}><option value="">Semua bulan</option>{bulan.map((b) => <option key={b} value={b}>{b}</option>)}</select></label>
            <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={draf.aktif} onChange={(e) => ubah({ aktif: e.target.checked })} /> Aktif</label>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Lini penerima <span className="font-normal text-ink-soft">(yang terakhir dicentang menerima sisa pembulatan)</span></p>
            <div className="space-y-2">
              {lini.map((c) => {
                const i = draf.porsi.findIndex((x) => x.companyId === c.id);
                return (
                  <div key={c.id} className="flex items-center gap-3 text-sm">
                    <label className="flex w-56 items-center gap-2"><input type="checkbox" checked={i >= 0} onChange={(e) => centang(c.id, e.target.checked)} /> {c.nama}</label>
                    {i >= 0 && draf.dasar === "PERSEN" && <><input className={`${kotak} w-24 text-right`} value={draf.porsi[i].persen} aria-label={`Persen ${c.nama}`}
                      onChange={(e) => ubah({ porsi: draf.porsi.map((x, j) => (j === i ? { ...x, persen: e.target.value } : x)) })} /> %</>}
                    {i >= 0 && <span className="text-xs text-ink-soft">urutan {i + 1}</span>}
                  </div>
                );
              })}
            </div>
            {draf.dasar === "PERSEN" && <p className={`mt-2 text-xs font-semibold ${Math.abs(jumlah - 100) < 0.0001 ? "text-emerald-700" : "text-red-700"}`}>Jumlah: {jumlah}% (harus 100%)</p>}
          </div>
          <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
            <label className="text-xs font-semibold text-ink-soft">Bulan contoh<br />
              <select className={`${kotak} mt-1`} value={contoh.bulan} onChange={(e) => { setContoh({ ...contoh, bulan: e.target.value }); setLihat(null); }}>{bulan.map((b) => <option key={b} value={b}>{b}</option>)}</select></label>
            <label className="text-xs font-semibold text-ink-soft">Kategori (opsional)<br />
              <select className={`${kotak} mt-1 max-w-xs`} value={contoh.kategori} onChange={(e) => { setContoh({ ...contoh, kategori: e.target.value }); setLihat(null); }}>
                <option value="">Pakai nominal contoh</option>{kategori.map((k) => <option key={`${k.arah}|${k.nama}`} value={`${k.arah}|${k.nama}`}>{k.arah === "MASUK" ? "Masuk" : "Keluar"}: {k.nama}</option>)}
              </select></label>
            {!contoh.kategori && <label className="text-xs font-semibold text-ink-soft">Nominal contoh<br /><input className={`${kotak} mt-1`} value={contoh.nominal} onChange={(e) => { setContoh({ ...contoh, nominal: e.target.value }); setLihat(null); }} /></label>}
            <button className={tombol} disabled={sibuk} onClick={() => void pratinjau()}>Pratinjau</button>
          </div>
          {lihat && (
            <div className="rounded-lg bg-netral-soft px-4 py-3 text-sm">
              <p className="mb-2">Total Rp {rp(lihat.total)}{lihat.jumlahTransaksi !== null ? ` dari ${lihat.jumlahTransaksi} transaksi` : ""} pada {lihat.bulan}, dasar {lihat.dasar}:</p>
              <ul>{lihat.bagian.map((x) => <li key={x.companyId} className="flex justify-between gap-4 sm:max-w-md"><span>{x.nama} ({x.persen}%)</span><span className="tabular-nums">Rp {rp(x.nominal)}</span></li>)}</ul>
              <p className="mt-2 font-semibold">Selisih dengan total: Rp {rp(lihat.selisih)}</p>
            </div>
          )}
          <div className="flex items-center gap-3">
            <button className={utama} disabled={sibuk || !lihat} onClick={() => void simpan()}>Simpan</button>
            <button className={tombol} disabled={sibuk} onClick={() => { setDraf(null); setLihat(null); setGalat(null); }}>Batal</button>
            {!lihat && <span className="text-xs text-ink-soft">Pratinjau dulu sebelum menyimpan.</span>}
          </div>
          <p className="text-xs text-ink-soft">Berlaku untuk bulan terbuka sesudah Sinkron. Bulan terkunci tidak berubah.</p>
        </div>
      )}
    </div>
  );
}

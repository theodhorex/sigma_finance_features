"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import { rpBulat } from "@/lib/format";

export type BarisPiutang = {
  id: string; nama: string; keterangan: string; statusLabel: string; statusNada: "hijau" | "biru" | "amber" | "abu";
  hari: number | null; lamaTeks: string; rentang: string;
  harga: number; diterima: number; diterimaTerakhir: string | null; piutang: number; lunas: boolean;
  keluar: number; keluarN: number; keluarTerakhir: string | null;
  jenis: "PROYEK" | "PENJUALAN" | "PENGADAAN"; companyId: string; bisaHapus: boolean;
};
type Kunci = "nama" | "statusLabel" | "hari" | "harga" | "diterima" | "piutang" | "keluar";
const KOLOM: { k: Kunci; label: string; kanan?: boolean; tengah?: boolean }[] = [
  { k: "nama", label: "Proyek / Klien" }, { k: "statusLabel", label: "Status", tengah: true }, { k: "hari", label: "Lama", kanan: true },
  { k: "harga", label: "Nilai proyek", kanan: true }, { k: "diterima", label: "Sudah diterima", kanan: true }, { k: "piutang", label: "Sisa piutang", kanan: true }, { k: "keluar", label: "Pengeluaran", kanan: true },
];
const NADA = { hijau: "text-emerald-600", biru: "text-brand", amber: "text-amber-600", abu: "text-ink-soft" } as const;

/** Daftar piutang per proyek bergaya SIGMA: kolom bisa diurutkan (klik judul), ada pencarian dan filter Semua / Belum lunas / Lunas. */
export default function TabelPiutang({ baris, lini, tampilLini }: { baris: BarisPiutang[]; lini: { id: string; nama: string }[]; tampilLini: boolean }) {
  const router = useRouter();
  const [galat, setGalat] = useState<string | null>(null);
  async function ubah(id: string, isi: { jenis?: string; companyId?: string }) {
    setGalat(null);
    const r = await fetch(`/api/proyek/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isi) });
    if (!r.ok) setGalat(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal menyimpan.");
    router.refresh();
  }
  async function hapus(b: BarisPiutang) {
    if (!confirm(`Hapus "${b.nama}"?`)) return;
    setGalat(null);
    const r = await fetch(`/api/proyek/${b.id}`, { method: "DELETE" });
    if (!r.ok) setGalat(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal menghapus.");
    router.refresh();
  }
  const [cari, setCari] = useState("");
  const [urut, setUrut] = useState<{ k: Kunci; naik: boolean } | null>(null);
  const [saring, setSaring] = useState<"semua" | "belum" | "lunas">("semua");

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const dasar = baris.filter((b) => saring === "semua" || (saring === "lunas" ? b.lunas : b.harga > 0 && !b.lunas));
    let d = q ? dasar.filter((b) => `${b.nama} ${b.keterangan} ${b.statusLabel}`.toLowerCase().includes(q)) : dasar;
    if (urut) {
      const { k, naik } = urut;
      d = [...d].sort((a, b) => {
        const x = a[k], y = b[k];
        if (x === null && y === null) return 0;
        if (x === null) return 1; // kosong selalu di bawah
        if (y === null) return -1;
        const r = typeof x === "string" ? x.localeCompare(y as string, "id") : (x as number) - (y as number);
        return naik ? r : -r;
      });
    }
    return d;
  }, [baris, cari, urut, saring]);

  const klik = (k: Kunci) => setUrut((u) => (u?.k === k ? (u.naik ? { k, naik: false } : null) : { k, naik: true }));
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input className="w-full max-w-xs rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand" placeholder="Cari proyek, klien, status…" value={cari} onChange={(e) => setCari(e.target.value)} />
          <div className="flex gap-1.5">
            {([["semua", "Semua"], ["belum", "Belum lunas"], ["lunas", "Lunas"]] as const).map(([id, teks]) => (
              <button key={id} type="button" aria-pressed={saring === id} onClick={() => setSaring(id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${saring === id ? "bg-brand text-white" : "border border-line bg-surface hover:border-brand"}`}>{teks}</button>
            ))}
          </div>
        </div>
        <span className="text-xs text-ink-soft">{tampil.length} dari {baris.length} piutang</span>
      </div>
      {galat && <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{galat}</p>}
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[1100px] border-collapse text-sm">
          <thead>
            <tr className="bg-netral-soft text-xs uppercase tracking-wide text-ink-soft">
              {KOLOM.map((c) => (
                <th key={c.k} aria-sort={urut?.k === c.k ? (urut.naik ? "ascending" : "descending") : "none"} className={`border-b border-line px-4 py-3 font-bold ${c.kanan ? "text-right" : c.tengah ? "text-center" : "text-left"}`}>
                  <button className={`inline-flex items-center gap-1.5 uppercase tracking-wide hover:text-ink ${urut?.k === c.k ? "text-brand" : ""}`} onClick={() => klik(c.k)}>
                    {c.label}
                    <Ikon nama="urut" className={`h-3.5 w-3.5 ${urut?.k === c.k ? "" : "opacity-50"}`} />
                  </button>
                </th>
              ))}
              <th className="border-b border-line px-4 py-3 text-left font-bold">Jenis{tampilLini ? " / Lini" : ""}</th>
            </tr>
          </thead>
          <tbody>
            {tampil.map((b) => (
              <tr key={b.id} className="border-b border-line/70 align-middle last:border-0 hover:bg-canvas/60">
                <td className="max-w-[340px] px-4 py-3">
                  <div className="font-semibold leading-snug">{b.nama}</div>
                  <div className="mt-0.5 text-xs leading-snug text-ink-soft">{b.keterangan}</div>
                </td>
                <td className={`whitespace-nowrap px-4 py-3 text-center text-xs font-bold uppercase tracking-wide ${NADA[b.statusNada]}`}>{b.statusLabel}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <div className={`tabular-nums ${b.hari === null ? "text-ink-soft" : "font-semibold"}`}>{b.lamaTeks}</div>
                  {b.rentang && <div className="mt-0.5 text-xs text-ink-soft">{b.rentang}</div>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{b.harga > 0 ? rpBulat(b.harga) : <span className="font-normal text-ink-soft">-</span>}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {b.diterima > 0 ? (<><div className="tabular-nums text-emerald-600">{rpBulat(b.diterima)}</div><div className="mt-0.5 text-xs text-ink-soft">terakhir {b.diterimaTerakhir}</div></>) : <span className="text-ink-soft">-</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {b.harga <= 0 ? <span className="text-ink-soft">-</span> : b.lunas ? <span className="font-semibold text-emerald-600">Lunas</span> : <span className="font-bold tabular-nums text-amber-600">{rpBulat(b.piutang)}</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {b.keluarN > 0 ? (<><div className="tabular-nums text-red-600">{rpBulat(b.keluar)}</div><div className="mt-0.5 text-xs text-ink-soft">{b.keluarN}× · terakhir {b.keluarTerakhir}</div></>) : <span className="text-ink-soft">-</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <select aria-label={`Jenis ${b.nama}`} className="rounded-md border border-line bg-surface px-2 py-1 text-xs" value={b.jenis} onChange={(e) => ubah(b.id, { jenis: e.target.value })}>
                    <option value="PROYEK">Proyek</option><option value="PENJUALAN">Penjualan</option><option value="PENGADAAN">Pengadaan</option>
                  </select>
                  <select aria-label={`Lini ${b.nama}`} className="ml-1.5 rounded-md border border-line bg-surface px-2 py-1 text-xs" value={b.companyId} onChange={(e) => ubah(b.id, { companyId: e.target.value })}>
                    {lini.map((l) => <option key={l.id} value={l.id}>{l.nama}</option>)}
                  </select>
                  {b.bisaHapus && <button type="button" className="ml-2 align-middle text-ink-soft hover:text-red-600" title="Hapus" aria-label={`Hapus ${b.nama}`} onClick={() => void hapus(b)}><Ikon nama="sampah" className="h-4 w-4" /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tampil.length === 0 && <p className="py-8 text-center text-sm text-ink-soft">Tidak ada piutang yang cocok.</p>}
      </div>
    </div>
  );
}

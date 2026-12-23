"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rupiah } from "@/lib/format";

export type BarisManual = { id: string; tanggal: string; jenis: string; uraian: string; kategori: string; rekening: string; nominal: number };
type Props = { kategori: { arah: string; nama: string }[]; rekening: string[]; proyek: string[]; terbaru: BarisManual[] };

const kelas = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm";

export default function KetikManual({ kategori, rekening, proyek, terbaru }: Props) {
  const router = useRouter();
  const [jenis, setJenis] = useState("Keluar");
  const [pesan, setPesan] = useState<{ baik: boolean; teks: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function panggil(url: string, init: RequestInit, berhasil: string): Promise<boolean> {
    setSibuk(true); setPesan(null);
    let ok = false;
    try {
      const res = await fetch(url, init);
      ok = res.ok;
      setPesan({ baik: ok, teks: ok ? berhasil : ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal." });
      if (ok) router.refresh();
    } catch { setPesan({ baik: false, teks: "Server tidak dapat dihubungi." }); }
    setSibuk(false);
    return ok;
  }

  function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    void panggil("/api/transaksi/manual", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(new FormData(f)), jenis }) }, "Transaksi tersimpan. Klik Sinkron agar masuk ke jurnal.")
      .then((ok) => { if (ok) for (const n of ["keterangan", "nominal"]) (f.elements.namedItem(n) as HTMLInputElement).value = ""; });
  }

  const arah = jenis === "Masuk" ? "MASUK" : "KELUAR";
  return (
    <div className="space-y-4">
      {rekening.length === 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Belum ada rekening. Tambahkan dulu di Pengaturan › Lini Bisnis &amp; Rekening.</p>}
      <form onSubmit={simpan} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold">Jenis<select className={kelas} value={jenis} onChange={(e) => setJenis(e.target.value)}><option>Masuk</option><option>Keluar</option><option>Pindah</option></select></label>
        <label className="text-sm font-semibold">Tanggal<input name="tanggal" type="date" required className={kelas} /></label>
        <label className="text-sm font-semibold">{jenis === "Pindah" ? "Dari rekening" : "Rekening"}
          <select name="rekening" required className={kelas}>{rekening.map((r) => <option key={r}>{r}</option>)}</select>
        </label>
        {jenis === "Pindah"
          ? <label className="text-sm font-semibold">Ke rekening<select name="rekeningKe" required className={kelas}>{rekening.map((r) => <option key={r}>{r}</option>)}</select></label>
          : <label className="text-sm font-semibold">Kategori
              <select name="kategori" className={kelas}><option value="">(belum ditentukan)</option>{kategori.filter((k) => k.arah === arah).map((k) => <option key={k.nama}>{k.nama}</option>)}</select>
            </label>}
        <label className="text-sm font-semibold sm:col-span-2">Keterangan<input name="keterangan" required={jenis !== "Pindah"} maxLength={300} className={kelas} /></label>
        <label className="text-sm font-semibold">Nominal (Rp)<input name="nominal" inputMode="decimal" required className={kelas} /></label>
        <label className="text-sm font-semibold">Proyek (boleh kosong)<input name="project" list="daftar-proyek" disabled={jenis === "Pindah"} className={kelas} /></label>
        <datalist id="daftar-proyek">{proyek.map((p) => <option key={p} value={p} />)}</datalist>
        <div><button type="submit" disabled={sibuk || !rekening.length} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">Simpan transaksi</button></div>
      </form>
      {pesan && <div role="status" className={`rounded-lg px-3 py-2 text-sm font-semibold ${pesan.baik ? "bg-good-soft text-emerald-800" : "bg-bad-soft text-red-800"}`}>{pesan.teks}</div>}
      {terbaru.length > 0 && (
        <div className="overflow-x-auto">
          <table className="tabel-dokumen">
            <thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th><th>Kategori</th><th>Rekening</th><th className="num">Nominal</th><th></th></tr></thead>
            <tbody>
              {terbaru.map((t) => (
                <tr key={t.id}>
                  <td>{t.tanggal}</td><td>{t.jenis}</td><td>{t.uraian}</td><td>{t.kategori || "-"}</td><td>{t.rekening}</td><td className="num">{rupiah(t.nominal)}</td>
                  <td><button type="button" disabled={sibuk} onClick={() => { if (confirm(`Hapus transaksi "${t.uraian}"?`)) void panggil(`/api/transaksi/manual?id=${t.id}`, { method: "DELETE" }, "Transaksi dihapus. Klik Sinkron."); }} className="text-sm font-semibold text-red-700">Hapus</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

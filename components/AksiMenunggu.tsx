"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLini } from "@/components/LiniContext";

/** Aksi massal untuk transaksi Menunggu Klasifikasi pada satu bulan: Alokasi, atau satu kategori ke satu company. */
export default function AksiMenunggu({ bulan, kategori }: { bulan: string; kategori: string[] }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [info, setInfo] = useState<{ teks: string; galat: boolean } | null>(null);
  const [kat, setKat] = useState(kategori[0] ?? "");
  const { daftar, utamaId } = useLini();
  const lain = daftar.filter((c) => c.id !== utamaId);
  const [company, setCompany] = useState(lain[0]?.id ?? "");
  const namaTujuan = lain.find((c) => c.id === company)?.nama ?? company;
  async function kirim(body: object, konfirmasi: string) {
    if (!confirm(konfirmasi)) return;
    setSibuk(true); setInfo(null);
    try {
      const res = await fetch("/api/company/terapkan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bulan, ...body }) });
      const j = (await res.json().catch(() => ({}))) as { error?: string; jumlah?: number; pesan?: string };
      if (res.ok) { setInfo({ teks: j.pesan ?? `${j.jumlah ?? 0} transaksi diperbarui.`, galat: !j.jumlah }); router.refresh(); } else setInfo({ teks: j.error ?? "Gagal.", galat: true });
    } catch { setInfo({ teks: "Server tidak dapat dihubungi.", galat: true }); }
    setSibuk(false);
  }
  const kotak = "rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";
  return (
    <div className="mb-5 space-y-3 rounded-xl border border-line bg-surface px-5 py-4">
      <div className="text-sm font-bold">Selesaikan Menunggu Klasifikasi · {bulan}</div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50" disabled={sibuk}
          onClick={() => void kirim({ aksi: "alokasi" }, "Bagi biaya bersama (kategori bertanda Alokasi, mis. gaji dan BPJS) bulan ini ke lini penerima alokasi menurut porsi pendapatan?")}>
          Terapkan Alokasi (kategori bertanda Alokasi)
        </button>
        <span className="mx-2 text-line">|</span>
        <select className={kotak} value={kat} onChange={(e) => setKat(e.target.value)} aria-label="Kategori">
          <option value="">Semua kategori yang menunggu</option>
          {kategori.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <span className="text-sm text-ink-soft">→</span>
        <select className={kotak} value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Lini tujuan">{lain.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}</select>
        <button className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-brand disabled:opacity-50" disabled={sibuk}
          onClick={() => void kirim({ aksi: "company", company, kategori: kat || undefined }, `Pindahkan ${kat ? `semua "${kat}"` : "SEMUA transaksi yang menunggu"} bulan ini ke ${namaTujuan}?`)}>
          Terapkan
        </button>
        <button className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-brand disabled:opacity-50" disabled={sibuk || !kat}
          title={kat ? undefined : "Pilih satu kategori dulu"}
          onClick={() => void kirim({ aksi: "alokasi", kategori: kat }, `Bagi semua "${kat}" bulan ini ke lini penerima alokasi menurut porsi pendapatan?`)}>
          Alokasi kategori ini
        </button>
        {sibuk && <span className="text-xs text-ink-soft">Memproses…</span>}
      </div>
      {info && <div role="status" className={`text-xs font-semibold ${info.galat ? "text-red-700" : "text-emerald-700"}`}>{info.teks}</div>}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rupiah } from "@/lib/format";
import type { StatusTutup } from "@/lib/tutup-buku";

export default function PanelTutupBuku({ status }: { status: StatusTutup[] }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function jalankan(s: StatusTutup, aksi: "tutup" | "batal") {
    const tanya = aksi === "tutup"
      ? `Tutup buku ${s.tahun} untuk ${s.nama}?\n\nLaba (rugi) ${rupiah(s.laba)} dipindahkan ke saldo laba ditahan per 31 Desember ${s.tahun}. Selama tertutup, bulan-bulan tahun itu tidak bisa dibuka.`
      : `Batalkan tutup buku ${s.tahun} untuk ${s.nama}? Jurnal penutupnya dihapus.`;
    if (!confirm(tanya)) return;
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch("/api/tutup-buku", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ company: s.companyId, tahun: s.tahun, aksi }) });
      if (!res.ok) setGalat(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal.");
      else router.refresh();
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }

  if (!status.length) return <p className="text-sm text-ink-soft">Belum ada jurnal. Tutup buku muncul di sini setelah ada pembukuan.</p>;
  return (
    <div className="space-y-3">
      {galat && <div role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm font-semibold text-red-800">{galat}</div>}
      <div className="overflow-x-auto">
        <table className="tabel-dokumen">
          <thead><tr><th>Tahun</th><th>Lini bisnis</th><th className="num">Laba (rugi)</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {status.map((s) => (
              <tr key={`${s.companyId}-${s.tahun}`}>
                <td>{s.tahun}</td>
                <td>{s.nama}</td>
                <td className="num">{rupiah(s.laba)}</td>
                <td>{s.ditutup ? `Ditutup ${s.ditutup.pada} oleh ${s.ditutup.oleh || "-"}` : s.halangan ?? "Siap ditutup"}</td>
                <td>
                  {s.ditutup
                    ? s.bisaBatal && <button type="button" disabled={sibuk} onClick={() => void jalankan(s, "batal")} className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:border-brand disabled:opacity-50">Batalkan</button>
                    : <button type="button" disabled={sibuk || !!s.halangan} onClick={() => void jalankan(s, "tutup")} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-40">Tutup buku</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

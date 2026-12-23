"use client";

import { TombolSimpan } from "@/components/ui/TombolSimpanBatal";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLini } from "@/components/LiniContext";

/** Pilihan lini untuk transaksi yang di lini utama bukan Input. Disimpan terpisah dari keputusan Input/Tidak Input. */
export default function PilihanCompany({ id, awal, companyId, status, onSelesai }: { id: string; awal: string | null; companyId: string | null; status: string | null; onSelesai?: () => void }) {
  const router = useRouter();
  const { daftar, utamaId } = useLini();
  const opsi = [{ nilai: "", label: "Ikut mesin" }, ...daftar.filter((c) => c.id !== utamaId).map((c) => ({ nilai: c.id, label: c.nama })), { nilai: "ALOKASI", label: "Bagi (porsi pendapatan)" }, { nilai: "belum", label: "Tahan (Menunggu)" }];
  const nama = (id: string) => daftar.find((c) => c.id === id)?.nama ?? (id === "belum" ? "Menunggu" : id);
  const [pilih, setPilih] = useState(awal ?? "");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  async function simpan() {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(`/api/transaksi/${id}/company`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ company: pilih }) });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) { router.refresh(); onSelesai?.(); } else setGalat(j.error ?? "Gagal menyimpan.");
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }
  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="mb-1.5 flex items-baseline justify-between text-xs font-semibold text-ink-soft">
        <span>Lini pemilik transaksi</span>
        <span className="font-normal">sekarang: {companyId ? nama(companyId) : "-"}{status ? ` (${status.toLowerCase()})` : ""}</span>
      </div>
      <div className="flex gap-2">
        <select className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand" value={pilih} onChange={(e) => setPilih(e.target.value)} aria-label="Lini">
          {opsi.map((o) => <option key={o.nilai} value={o.nilai}>{o.label}</option>)}
        </select>
        <TombolSimpan judul="Simpan lini" disabled={sibuk} onClick={() => void simpan()} />
      </div>
      {galat && <div role="alert" className="mt-2 rounded-lg bg-bad-soft px-3 py-2 text-xs font-semibold text-red-800">{galat}</div>}
    </div>
  );
}

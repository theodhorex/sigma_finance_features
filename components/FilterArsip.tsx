"use client";

import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import { NAMA_BULAN } from "@/lib/periode";

/** Filter Report Archive: dropdown Bulan dan dropdown Tahun (gaya sama dengan pemilih periode di halaman lain). "Semua" = tanpa saring. */
export default function FilterArsip({ tahun, bulan, tahunTersedia }: { tahun: string; bulan: string; tahunTersedia: string[] }) {
  const router = useRouter();
  const pergi = (t: string, b: string) => {
    const u = new URLSearchParams();
    if (t) u.set("tahun", t);
    if (b) u.set("bulan", b);
    router.push(`/arsip${u.size ? `?${u.toString()}` : ""}`);
  };
  const pilih = "cursor-pointer bg-transparent py-2 pr-1 font-medium outline-none";
  return (
    <div className="no-print mb-5 inline-flex items-stretch overflow-hidden rounded-xl border border-line bg-surface">
      <label className="flex items-center gap-2 px-3 text-sm">
        <Ikon nama="kalender" className="h-4 w-4 text-brand" />
        <span className="font-semibold">Bulan</span>
        <select className={pilih} value={bulan} onChange={(e) => pergi(tahun, e.target.value)} aria-label="Pilih bulan">
          <option value="">Semua bulan</option>
          {NAMA_BULAN.slice(1).map((n, i) => <option key={n} value={String(i + 1).padStart(2, "0")}>{n}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 border-l border-line px-3 text-sm">
        <span className="font-semibold">Tahun</span>
        <select className={pilih} value={tahun} onChange={(e) => pergi(e.target.value, bulan)} aria-label="Pilih tahun">
          <option value="">Semua tahun</option>
          {tahunTersedia.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
    </div>
  );
}

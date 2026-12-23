"use client";

import { useRouter } from "next/navigation";

export type OpsiLini = { nilai: string; label: string };

/** Dropdown cakupan Kamus Kategori: satu lini bisnis (kamus akun buku itu) atau "Semua" (aturan alokasi lintas lini). */
export default function PilihLiniKamus({ nilai, opsi }: { nilai: string; opsi: OpsiLini[] }) {
  const router = useRouter();
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm">
      <span className="font-medium">Lini bisnis</span>
      <select className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm outline-none focus:border-brand" value={nilai}
        onChange={(e) => router.push(`/pengaturan?bagian=kamus&lini=${encodeURIComponent(e.target.value)}`)}>
        {opsi.map((o) => <option key={o.nilai} value={o.nilai}>{o.label}</option>)}
      </select>
    </label>
  );
}

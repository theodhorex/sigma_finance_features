"use client";

import { useRouter } from "next/navigation";

export type OpsiFilter = { label: string; href: string; aktif: boolean };

/** Filter berbentuk dropdown: memilih opsi langsung membuka alamatnya (filter disimpan di URL). */
export default function FilterDropdown({ judul, opsi }: { judul: string; opsi: OpsiFilter[] }) {
  const router = useRouter();
  const sekarang = Math.max(0, opsi.findIndex((o) => o.aktif));
  return (
    <label className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm">
      <span className="font-semibold">{judul}</span>
      <select className="cursor-pointer bg-transparent py-2 pr-1 font-medium outline-none" value={sekarang} aria-label={judul} onChange={(e) => router.push(opsi[Number(e.target.value)].href)}>
        {opsi.map((o, i) => <option key={o.label} value={i}>{o.label}</option>)}
      </select>
    </label>
  );
}

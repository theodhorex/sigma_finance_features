"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useLini } from "@/components/LiniContext";

/** Pemilih lini bisnis: Gabungan atau satu lini. Disimpan di alamat (?company=); lini utama = tanpa parameter. */
export default function PilihCompany() {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const { daftar, utamaId } = useLini();
  if (daftar.length < 2) return null;
  const opsi = [{ id: "all", nama: "Gabungan (semua lini)" }, ...daftar];
  const sekarang = sp.get("company") ?? utamaId;
  const ganti = (id: string) => {
    const q = new URLSearchParams(sp.toString());
    if (id === utamaId) q.delete("company"); else q.set("company", id);
    const s = q.toString();
    router.push(s ? `${path}?${s}` : path);
  };
  return (
    <label className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold">
      Lini Usaha
      <select
        value={opsi.some((d) => d.id === sekarang) ? sekarang : utamaId}
        onChange={(e) => ganti(e.target.value)}
        className="min-w-0 cursor-pointer bg-transparent py-2 pr-1 text-sm font-bold text-ink outline-none"
        aria-label="Pilih lini usaha"
      >
        {opsi.map((d) => <option key={d.id} value={d.id}>{d.nama}</option>)}
      </select>
    </label>
  );
}

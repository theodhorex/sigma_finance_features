"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";

export default function HapusFaktur({ id, nomor }: { id: string; nomor: string }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  async function hapus() {
    if (!confirm(`Hapus faktur ${nomor}? Bulan terkait perlu dihitung ulang.`)) return;
    setSibuk(true);
    try {
      const res = await fetch(`/api/faktur?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) router.refresh(); else alert(j.error ?? "Gagal menghapus.");
    } catch { alert("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }
  return (
    <button className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft hover:border-red-400 hover:text-red-600 disabled:opacity-40" title="Hapus faktur" aria-label={`Hapus faktur ${nomor}`} disabled={sibuk} onClick={() => void hapus()}>
      <Ikon nama="sampah" className="h-4 w-4" />
    </button>
  );
}

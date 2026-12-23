"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function HapusBatch({ id }: { id: string }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  async function hapus() {
    if (!confirm("Hapus batch ini beserta seluruh barisnya? Hitung ulang periode terkait setelahnya.")) return;
    setSibuk(true);
    const res = await fetch(`/api/import?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) alert((await res.json()).error ?? "Gagal menghapus");
    setSibuk(false);
    router.refresh();
  }
  return <button disabled={sibuk} onClick={() => void hapus()} className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50">Hapus</button>;
}

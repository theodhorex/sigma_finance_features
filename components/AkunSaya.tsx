"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Akun } from "@/lib/auth";

export default function AkunSaya({ akun }: { akun: Pick<Akun, "username" | "nama" | "peran"> }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState(false);
  if (akun.username === "lokal") return null;

  async function keluar() {
    setSibuk(true);
    setGalat(false);
    try {
      const hasil = await fetch("/api/auth/keluar", { method: "POST" });
      if (hasil.ok) {
        router.replace("/masuk");
        router.refresh();
        return;
      }
    } catch { /* tombol bisa dipakai kembali */ }
    setGalat(true);
    setSibuk(false);
  }

  return (
    <div className="flex items-center justify-end gap-2 text-sm">
      <span className="hidden max-w-28 truncate text-ink-soft sm:inline" title={`${akun.nama} · ${akun.peran === "ADMIN" ? "Admin" : "Pencatat"}`}>{akun.nama}</span>
      <button type="button" disabled={sibuk} onClick={() => void keluar()} className="rounded-lg border border-line px-2.5 py-1.5 font-semibold hover:border-brand disabled:opacity-60">
        {sibuk ? "Keluar…" : "Keluar"}
      </button>
      {galat && <span role="alert" className="text-red-700">Gagal keluar. Coba lagi.</span>}
    </div>
  );
}

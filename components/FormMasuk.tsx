"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const kelas = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm";

export default function FormMasuk({ pertama }: { pertama: boolean }) {
  const router = useRouter();
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const isian = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (pertama && isian.sandi !== isian.ulang) return setGalat("Ulangan kata sandi tidak sama.");
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(pertama ? "/api/auth/pertama" : "/api/auth/masuk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isian) });
      if (res.ok) { router.replace(pertama ? "/pasang" : "/"); router.refresh(); return; }
      setGalat(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal masuk.");
    } catch { setGalat("Server tidak dapat dihubungi."); }
    setSibuk(false);
  }

  return (
    <form onSubmit={kirim} className="space-y-3">
      {pertama && <label className="block text-sm font-semibold">Nama lengkap<input name="nama" className={kelas} autoComplete="name" required /></label>}
      <label className="block text-sm font-semibold">Nama pengguna<input name="username" className={kelas} autoComplete="username" required /></label>
      <label className="block text-sm font-semibold">Kata sandi<input name="sandi" type="password" className={kelas} autoComplete={pertama ? "new-password" : "current-password"} minLength={pertama ? 8 : undefined} required /></label>
      {pertama && <label className="block text-sm font-semibold">Ulangi kata sandi<input name="ulang" type="password" className={kelas} autoComplete="new-password" required /></label>}
      {galat && <div role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm font-semibold text-red-800">{galat}</div>}
      <button type="submit" disabled={sibuk} className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {sibuk ? "Memproses…" : pertama ? "Buat akun" : "Masuk"}
      </button>
    </form>
  );
}

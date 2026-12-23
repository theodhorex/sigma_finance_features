"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type BarisPengguna = { id: string; username: string; nama: string; peran: string; aktif: boolean };
const kelas = "rounded-lg border border-line bg-surface px-3 py-2 text-sm";
const tombol = "rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:border-brand disabled:opacity-50";

export default function PanelPengguna({ daftar }: { daftar: BarisPengguna[] }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ baik: boolean; teks: string } | null>(null);

  async function kirim(method: "POST" | "PATCH", body: object, berhasil: string): Promise<boolean> {
    setSibuk(true); setPesan(null);
    let ok = false;
    try {
      const res = await fetch("/api/pengguna", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      ok = res.ok;
      setPesan({ baik: ok, teks: ok ? berhasil : ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal." });
      if (ok) router.refresh();
    } catch { setPesan({ baik: false, teks: "Server tidak dapat dihubungi." }); }
    setSibuk(false);
    return ok;
  }

  return (
    <div className="space-y-4">
      {pesan && <div role="status" className={`rounded-lg px-3 py-2 text-sm font-semibold ${pesan.baik ? "bg-good-soft text-emerald-800" : "bg-bad-soft text-red-800"}`}>{pesan.teks}</div>}
      <div className="overflow-x-auto">
        <table className="tabel-dokumen">
          <thead><tr><th>Nama pengguna</th><th>Nama</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {daftar.map((p) => (
              <tr key={p.id}>
                <td>{p.username}</td>
                <td>{p.nama}</td>
                <td>
                  <select aria-label={`Peran ${p.username}`} className={kelas} value={p.peran} disabled={sibuk} onChange={(e) => void kirim("PATCH", { id: p.id, peran: e.target.value }, "Peran diubah.")}>
                    <option value="ADMIN">Admin</option>
                    <option value="PENCATAT">Pencatat</option>
                  </select>
                </td>
                <td>{p.aktif ? "Aktif" : "Nonaktif"}</td>
                <td className="space-x-2">
                  <button type="button" className={tombol} disabled={sibuk} onClick={() => void kirim("PATCH", { id: p.id, aktif: !p.aktif }, p.aktif ? "Pengguna dinonaktifkan." : "Pengguna diaktifkan.")}>{p.aktif ? "Nonaktifkan" : "Aktifkan"}</button>
                  <form className="inline-flex gap-1" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; void kirim("PATCH", { id: p.id, sandi: new FormData(f).get("sandi") }, "Kata sandi diganti; pengguna harus masuk lagi.").then((ok) => ok && f.reset()); }}>
                    <input name="sandi" type="password" aria-label={`Kata sandi baru ${p.username}`} placeholder="Kata sandi baru" autoComplete="new-password" minLength={8} required className={kelas} />
                    <button type="submit" className={tombol} disabled={sibuk}>Ganti</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="flex flex-wrap items-end gap-2 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; void kirim("POST", Object.fromEntries(new FormData(f)), "Pengguna ditambahkan.").then((ok) => ok && f.reset()); }}>
        <input name="username" aria-label="Nama pengguna" placeholder="Nama pengguna" required className={kelas} autoComplete="off" />
        <input name="nama" aria-label="Nama lengkap" placeholder="Nama lengkap" required className={kelas} />
        <input name="sandi" type="password" aria-label="Kata sandi" placeholder="Kata sandi (min. 8)" minLength={8} required className={kelas} autoComplete="new-password" />
        <select name="peran" aria-label="Peran" className={kelas} defaultValue="PENCATAT">
          <option value="PENCATAT">Pencatat</option>
          <option value="ADMIN">Admin</option>
        </select>
        <button type="submit" disabled={sibuk} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">Tambah pengguna</button>
      </form>
      <p className="text-xs text-ink-soft"><b>Pencatat</b> boleh: impor, keputusan transaksi, jurnal umum, faktur, aset, hutang, kas dan bank, persediaan, Sinkron, dan Generate Report. <b>Admin</b> juga mengubah pengaturan, mengunci bulan, tutup buku, mengelola pengguna, dan cadangan.</p>
    </div>
  );
}

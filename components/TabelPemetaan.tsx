"use client";

import { useRouter } from "next/navigation";

type Baris = { id: string; jenis: string; nama: string; kolom: string };

export default function TabelPemetaan({ daftar }: { daftar: Baris[] }) {
  const router = useRouter();
  async function lupakan(id: string) {
    if (!confirm("Lupakan pemetaan ini? Berkas berbentuk sama akan diminta dipetakan lagi.")) return;
    await fetch(`/api/import/templat?id=${id}`, { method: "DELETE" });
    router.refresh();
  }
  return (
    <div className="overflow-x-auto">
      <table className="tabel-dokumen">
        <thead><tr><th>Jenis</th><th>Contoh berkas</th><th>Kolom</th><th></th></tr></thead>
        <tbody>{daftar.map((d) => <tr key={d.id}><td>{d.jenis}</td><td>{d.nama}</td><td>{d.kolom}</td><td><button type="button" onClick={() => void lupakan(d.id)} className="text-sm font-semibold text-red-700">Lupakan</button></td></tr>)}</tbody>
      </table>
    </div>
  );
}

import { cekAkhirBulan } from "@/lib/cek";

/** Tabel hasil Cek Akhir Bulan satu bulan (padanan tab Cek V7). Tampil di box tersendiri di bawah laporan. */
export default async function CekAkhirBulan({ bulan }: { bulan: string }) {
  const cek = await cekAkhirBulan(bulan);
  return (
    <div className="overflow-x-auto">
      <table className="tabel-dokumen">
        <thead><tr><th>Pemeriksaan</th><th>Hasil</th><th>Keterangan</th></tr></thead>
        <tbody>
          {cek.baris.map((c) => (
            <tr key={c.pemeriksaan}>
              <td>{c.pemeriksaan}</td>
              <td><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${c.hasil === "OK" ? "bg-good-soft text-emerald-700" : "bg-bad-soft text-red-700"}`}>{c.hasil}</span></td>
              <td className="text-xs text-ink-soft">{c.keterangan}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={`mt-4 flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${cek.status === "AMAN" ? "bg-good-soft text-emerald-800" : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"}`}>
        <span className="font-bold">STATUS AKHIR</span>
        <span className="font-semibold">{cek.status}</span>
      </div>
    </div>
  );
}

import Link from "next/link";
import { labaRugiSegmen } from "@/lib/segmen";
import { rupiah } from "@/lib/format";
import { periodeTeks } from "@/lib/periode";
import { ambilPengaturanLaporan } from "@/lib/pengaturan-laporan";
import { ID_ALL } from "@/lib/company";
import { JudulDokumen } from "@/components/ui/Dokumen";

/** Laba Rugi satu bulan, satu kolom per lini dan total. Angka hasil alokasi bisa diklik sampai transaksi sumbernya. */
export default async function LabaRugiSegmen({ bulan }: { bulan: string }) {
  const [s, set] = await Promise.all([labaRugiSegmen([bulan]), ambilPengaturanLaporan(ID_ALL)]);
  const alokasi = (k: string) => k === "pendapatanAlokasi" || k === "bebanAlokasi";
  return (
    <section aria-label="Laba Rugi per lini">
      <JudulDokumen entitas={set.namaPerusahaan} judul="LAPORAN LABA RUGI PER LINI BISNIS" periode={`Periode ${periodeTeks(bulan)}`} />
      <div className="overflow-x-auto">
        <table className="tabel-dokumen min-w-[900px]">
          <thead><tr><th>Uraian</th>{s.kolom.map((k) => <th key={k.id} className="num">{k.nama}</th>)}<th className="num">Total</th></tr></thead>
          <tbody>
            {s.baris.map((b) => (
              <tr key={b.kunci} className={b.kunci === "laba" ? "tot" : "line"}>
                <td>{b.label}</td>
                {b.nilai.map((v, i) => (
                  <td key={s.kolom[i].id} className={`num ${b.kunci === "laba" ? "ganda" : ""}`}>
                    {alokasi(b.kunci) && v !== 0
                      ? <Link className="text-brand underline" href={`/rincian-alokasi?bulan=${bulan}&lini=${s.kolom[i].id}&jenis=${b.kunci === "bebanAlokasi" ? "beban" : "pendapatan"}`}>{rupiah(v)}</Link>
                      : rupiah(v)}
                  </td>
                ))}
                <td className={`num font-bold ${b.kunci === "laba" ? "ganda" : ""}`}>{rupiah(b.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink-soft">&quot;Dari alokasi&quot; = bagian biaya atau pendapatan bersama menurut Aturan Alokasi dan kategori yang dibagi. Kolom Menunggu Lini Bisnis (bila ada) berisi transaksi yang lininya belum diputuskan.</p>
    </section>
  );
}

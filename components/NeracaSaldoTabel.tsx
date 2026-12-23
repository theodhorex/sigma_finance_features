import { neracaSaldo } from "@/lib/laporan";
import { rupiah } from "@/lib/format";
import { periodeTeks } from "@/lib/periode";
import { ambilPengaturanLaporan } from "@/lib/pengaturan-laporan";
import { JudulDokumen } from "@/components/ui/Dokumen";

/** Neraca Saldo per akun (saldo awal, mutasi, saldo akhir) satu bulan, gaya dokumen. Tampil di halaman Laporan Keuangan, sebelum Catatan; tidak ikut cetak. */
export default async function NeracaSaldoTabel({ bulan, companyId }: { bulan: string; companyId: string }) {
  const [{ baris, total }, set] = await Promise.all([neracaSaldo(bulan, companyId), ambilPengaturanLaporan(companyId)]);
  const seimbang = Math.abs(total.akhirD - total.akhirK) < 0.01 && Math.abs(total.mutD - total.mutK) < 0.01 && Math.abs(total.awalD - total.awalK) < 0.01;
  return (
    <section className="no-print" aria-label="Neraca Saldo">
      <JudulDokumen entitas={set.namaPerusahaan} judul="NERACA SALDO" periode={`Periode ${periodeTeks(bulan)}`} />
      <div className="mb-3 text-center">
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${seimbang ? "bg-good-soft text-emerald-700" : "bg-bad-soft text-red-700"}`}>{seimbang ? "SEIMBANG" : "TIDAK SEIMBANG"}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="tabel-dokumen min-w-[900px]">
          <thead>
            <tr>
              <th>Kode</th><th>Nama Akun</th>
              <th className="num">Awal Debit</th><th className="num">Awal Kredit</th><th className="num">Mutasi Debit</th><th className="num">Mutasi Kredit</th>
              <th className="num">Akhir Debit</th><th className="num">Akhir Kredit</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((b) => (
              <tr key={b.kode}>
                <td className="font-mono text-xs">{b.kode}</td><td>{b.nama}</td>
                {[b.awalD, b.awalK, b.mutD, b.mutK, b.akhirD, b.akhirK].map((v, i) => <td key={i} className="num">{rupiah(v)}</td>)}
              </tr>
            ))}
            <tr className="tot">
              <td></td><td>TOTAL</td>
              {[total.awalD, total.awalK, total.mutD, total.mutK, total.akhirD, total.akhirK].map((v, i) => <td key={i} className="num ganda">{rupiah(v)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

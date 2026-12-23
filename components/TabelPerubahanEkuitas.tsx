import type { PerubahanEkuitas } from "@/lib/laporan";
import { rupiah } from "@/lib/format";

const Angka = ({ v, kelas = "" }: { v: number; kelas?: string }) => <td className={`num ${kelas}`}>{rupiah(v)}</td>;

/** Tabel Perubahan Ekuitas; dipakai di Laporan Keuangan dan menu Ekuitas supaya angkanya selalu sama. */
export default function TabelPerubahanEkuitas({ pe }: { pe: PerubahanEkuitas }) {
  return (
    <div className="overflow-x-auto">
      <table className="tabel-dokumen">
        <thead><tr><th>Uraian</th><th className="num">Modal disetor</th><th className="num">Tambahan modal</th><th className="num">Laba ditahan</th><th className="num">Laba berjalan</th><th className="num">Total</th></tr></thead>
        <tbody>
          {pe.baris.map((b) => <tr key={b.uraian}><td>{b.uraian}</td>{[b.modalDisetor, b.tambahanModal, b.labaDitahan, b.labaBerjalan, b.total].map((v, i) => <Angka key={i} v={v} />)}</tr>)}
          <tr className="tot"><td>SALDO AKHIR BULAN</td>{[pe.akhir.modalDisetor, pe.akhir.tambahanModal, pe.akhir.labaDitahan, pe.akhir.labaBerjalan, pe.akhir.total].map((v, i) => <Angka key={i} v={v} kelas="ganda" />)}</tr>
        </tbody>
      </table>
    </div>
  );
}

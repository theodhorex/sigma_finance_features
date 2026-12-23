import type { ReactNode } from "react";
import { labaRugiTampil, neraca, perubahanEkuitas } from "@/lib/laporan";
import { periodeTeks, tanggalAkhirTeks, labelBulan, statusBulan, KETERANGAN_BULAN_KOSONG } from "@/lib/periode";
import { rupiah } from "@/lib/format";
import { nomorCatatan } from "@/lib/catatan";
import { ambilPengaturanLaporan } from "@/lib/pengaturan-laporan";
import { JudulDokumen } from "@/components/ui/Dokumen";
import CatatanLaporan from "@/components/CatatanLaporan";
import TabelPerubahanEkuitas from "@/components/TabelPerubahanEkuitas";
import NeracaSaldoTabel from "@/components/NeracaSaldoTabel";

const Angka = ({ v, kelas = "" }: { v: number; kelas?: string }) => <td className={`num ${kelas}`}>{rupiah(v)}</td>;

/** Satu baris laporan gaya dokumen: line = rincian per akun, sub = jumlah, tot = total akhir (ganda = garis ganda di bawahnya). */
function Baris({ jenis = "line", k, n, a, b, cat, ganda, nomor }: { nomor?: Record<string, number>; jenis?: "line" | "sub" | "tot"; k?: string; n: string; a: number; b?: number; cat?: number | string; ganda?: boolean }) {
  const garis = jenis === "line" ? "" : ganda ? "ganda" : "garis";
  return (
    <tr className={jenis}>
      <td>{k && <span className="kode">{k}</span>}{n}</td>
      <td className="tengah">{cat ?? (k ? nomor?.[k] ?? "" : "")}</td>
      <Angka v={a} kelas={garis} />
      {b !== undefined && <Angka v={b} kelas={garis} />}
    </tr>
  );
}
const Sec = ({ t, kolom }: { t: string; kolom: number }) => <tr className="sec"><td colSpan={kolom}>{t}</td></tr>;
const Kepala = ({ kolom }: { kolom: string[] }) => (
  <thead><tr><th>Uraian</th><th className="tengah">Catatan</th>{kolom.map((c) => <th key={c} className="num">{c}</th>)}</tr></thead>
);

/**
 * Laporan keuangan satu bulan bergaya dokumen (mengikuti PDF), urutan: Laba Rugi, Neraca, Perubahan Ekuitas, [Neraca Saldo], Catatan atas Laporan Keuangan.
 * Neraca Saldo hanya tampil di layar (denganNeracaSaldo); status Cek Akhir Bulan ada di box terpisah (CekAkhirBulan).
 */
export default async function LaporanBulanan({ bulan, denganNeracaSaldo = false, catatanBisaDiedit = false, companyId, sesudahLabaRugi }: { bulan: string; denganNeracaSaldo?: boolean; catatanBisaDiedit?: boolean; companyId: string; sesudahLabaRugi?: ReactNode }) {
  // Bulan sebelum operasional / yang belum berlangsung: semua angka 0. Dipakai bulan 2026-01 (belum ada jurnal) sebagai sumber angka nol,
  // karena angka laba rugi bersifat kumulatif sehingga bulan masa depan akan ikut membawa saldo bulan sebelumnya.
  const status = statusBulan(bulan);
  const kosong = status !== "AKTIF";
  const sumber = kosong ? "1900-01" : bulan;
  const [lr, nr, pe, set, nomor] = await Promise.all([labaRugiTampil(sumber, companyId), neraca(sumber, companyId), perubahanEkuitas(sumber, companyId), ambilPengaturanLaporan(companyId), nomorCatatan(companyId)]);
  const per = labelBulan(bulan);
  const ent = set.namaPerusahaan;
  const sekat = "border-t border-dashed border-line pt-10";
  return (
    <div className="space-y-10">
      <section>
        <JudulDokumen entitas={ent} judul="LAPORAN LABA RUGI" periode={`Periode ${periodeTeks(bulan)}`} />
        <table className="tabel-dokumen">
          <Kepala kolom={[per, "Tahun buku s.d. bulan ini"]} />
          <tbody>
            <Sec t="PENDAPATAN USAHA" kolom={4} />
            {lr.pendapatan.map((r) => <Baris nomor={nomor} key={r.kode} k={/^\d-/.test(r.kode) ? r.kode : undefined} n={r.nama} a={r.bulanIni} b={r.akumulasi} />)}
            <Baris jenis="sub" n="Total Pendapatan Usaha" a={lr.totalPendapatan} b={lr.totalPendapatanAkumulasi} />
            <Sec t="HARGA POKOK PENJUALAN (HPP)" kolom={4} />
            {lr.hpp.map((r) => <Baris nomor={nomor} key={r.kode} k={r.kode} n={r.nama} a={r.bulanIni} b={r.akumulasi} />)}
            <Baris jenis="sub" n="Total HPP" a={lr.totalHpp} b={lr.totalHppAkumulasi} />
            <Baris jenis="tot" n="LABA KOTOR" a={lr.labaKotor} b={lr.labaKotorAkumulasi} />
            <Sec t="BEBAN OPERASIONAL" kolom={4} />
            {lr.beban.map((r) => <Baris nomor={nomor} key={r.kode} k={r.kode} n={r.nama} a={r.bulanIni} b={r.akumulasi} />)}
            <Baris jenis="sub" n="Total Beban Operasional" a={lr.totalBeban} b={lr.totalBebanAkumulasi} />
            <Sec t="PENDAPATAN LAIN" kolom={4} />
            {lr.pendapatanLain.map((r) => <Baris nomor={nomor} key={r.kode} k={r.kode} n={r.nama} a={r.bulanIni} b={r.akumulasi} />)}
            <Baris jenis="sub" n="Total Pendapatan Lain" a={lr.totalPendapatanLain} b={lr.totalPendapatanLainAkumulasi} />
            <Baris jenis="tot" ganda n="LABA (RUGI) BERSIH" a={lr.labaBersih} b={lr.labaBersihAkumulasi} />
          </tbody>
        </table>
      </section>

      {sesudahLabaRugi && <section className={sekat}>{sesudahLabaRugi}</section>}

      <section className={`${sekat} break-before-page`}>
        <JudulDokumen entitas={ent} judul="LAPORAN POSISI KEUANGAN (NERACA)" periode={`Per tanggal ${tanggalAkhirTeks(bulan)}`} />
        <table className="tabel-dokumen">
          <Kepala kolom={[`Akhir ${per}`, "Awal bulan"]} />
          <tbody>
            <Sec t="ASET" kolom={4} />
            {nr.aset.map((r) => <Baris nomor={nomor} key={r.kode} k={r.kode} n={r.nama} a={r.akhir} b={r.awal} />)}
            <Baris jenis="tot" ganda n="TOTAL ASET" a={nr.totalAset} b={nr.totalAsetAwal} />
            <Sec t="LIABILITAS" kolom={4} />
            {nr.liabilitas.map((r) => <Baris nomor={nomor} key={r.kode} k={r.kode} n={r.nama} a={r.akhir} b={r.awal} />)}
            <Baris jenis="tot" n="TOTAL LIABILITAS" a={nr.totalLiabilitas} b={nr.totalLiabilitasAwal} />
            <Sec t="EKUITAS" kolom={4} />
            {nr.ekuitas.map((r) => <Baris nomor={nomor} key={r.kode} k={r.kode} n={r.nama} a={r.akhir} b={r.awal} />)}
            <Baris n="Laba (Rugi) Tahun Berjalan" cat={9} a={nr.labaBerjalanAkhir} b={nr.labaBerjalanAwal} />
            <Baris jenis="tot" n="TOTAL EKUITAS" a={nr.totalEkuitas} b={nr.totalEkuitasAwal} />
            <Baris jenis="tot" ganda n="TOTAL LIABILITAS DAN EKUITAS" a={nr.totalLiabilitas + nr.totalEkuitas} b={nr.totalLiabilitasAwal + nr.totalEkuitasAwal} />
            <tr className="text-xs italic text-ink-soft"><td>Selisih Aset - (Liabilitas + Ekuitas), harus 0</td><td></td><Angka v={nr.selisih} /><Angka v={nr.selisihAwal} /></tr>
          </tbody>
        </table>
      </section>

      <section className={sekat}>
        <JudulDokumen entitas={ent} judul="LAPORAN PERUBAHAN EKUITAS" periode={`Periode ${periodeTeks(bulan)}`} />
        <TabelPerubahanEkuitas pe={pe} />
      </section>

      {denganNeracaSaldo && !kosong && <div className={sekat}><NeracaSaldoTabel bulan={bulan} companyId={companyId} /></div>}

      <div className={sekat}>
        {kosong ? (
          <section className="break-before-page space-y-4">
            <JudulDokumen entitas={ent} judul="CATATAN ATAS LAPORAN KEUANGAN" periode={`Periode ${periodeTeks(bulan)}`} />
            <p className="text-sm">{KETERANGAN_BULAN_KOSONG[status]}</p>
          </section>
        ) : <CatatanLaporan bulan={bulan} companyId={companyId} editable={catatanBisaDiedit} />}
      </div>
    </div>
  );
}

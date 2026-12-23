import { labaRugiTampil, neraca } from "@/lib/laporan";
import { saringJurnal } from "@/lib/company";
import { prisma } from "@/lib/prisma";
import { BULAN_MULAI, BULAN_PENCATATAN, TAHUN_AWAL, labelBulan, statusBulan, KETERANGAN_BULAN_KOSONG } from "@/lib/periode";
import { rupiah } from "@/lib/format";
import { ambilPengaturanLaporan } from "@/lib/pengaturan-laporan";
import { JudulDokumen } from "@/components/ui/Dokumen";

/** Laporan satu tahun: Laba Rugi per bulan dan Neraca pada akhir bulan terakhir yang sudah berjurnal. */
export default async function LaporanTahunan({ companyId, tahun = TAHUN_AWAL }: { companyId: string; tahun?: number }) {
  const ada = await prisma.jurnal.groupBy({ by: ["periode"], where: { ...saringJurnal(companyId), sumber: { not: "SALDO_AWAL" } } });
  const bulanAda = BULAN_PENCATATAN.filter((b) => b.startsWith(`${tahun}-`) && ada.some((x) => x.periode === b));
  if (bulanAda.length === 0) return <p className="text-sm text-ink-soft">Belum ada jurnal tahun {tahun}. Hitung ulang bulan di Laporan Keuangan dulu.</p>;
  // Kolom = Januari-Desember tahun itu. Bulan tanpa jurnal diisi nol.
  const semua = Array.from({ length: 12 }, (_, i) => `${tahun}-${String(i + 1).padStart(2, "0")}`);
  const nol = { pendapatan: [], hpp: [], beban: [], pendapatanLain: [] };
  const laporan = await Promise.all(semua.map(async (b) => (bulanAda.includes(b) ? labaRugiTampil(b, companyId) : nol as Pick<Awaited<ReturnType<typeof labaRugiTampil>>, "pendapatan" | "hpp" | "beban" | "pendapatanLain">)));
  const terakhir = bulanAda[bulanAda.length - 1];
  const nr = await neraca(terakhir, companyId);
  const akun = new Map<string, { nama: string; kel: string }>();
  for (const l of laporan) for (const [kel, rows] of [["Pendapatan Usaha", l.pendapatan], ["HPP", l.hpp], ["Beban Operasional", l.beban], ["Pendapatan Lain", l.pendapatanLain]] as const) for (const r of rows) akun.set(r.kode, { nama: r.nama, kel });
  const nilai = (kode: string, i: number) => { const r = [...laporan[i].pendapatan, ...laporan[i].hpp, ...laporan[i].beban, ...laporan[i].pendapatanLain].find((x) => x.kode === kode); return r?.bulanIni ?? 0; };
  const kelompok = ["Pendapatan Usaha", "HPP", "Beban Operasional", "Pendapatan Lain"];
  const jumlahKel = (kel: string, i: number) => [...akun.entries()].filter(([, v]) => v.kel === kel).reduce((t, [kode]) => t + nilai(kode, i), 0);
  const total = (f: (i: number) => number) => laporan.reduce((t, _, i) => t + f(i), 0);
  const laba = (i: number) => jumlahKel("Pendapatan Usaha", i) - jumlahKel("HPP", i) - jumlahKel("Beban Operasional", i) + jumlahKel("Pendapatan Lain", i);
  const set = await ambilPengaturanLaporan(companyId);
  return (
    <div className="space-y-10">
      <section>
        <JudulDokumen entitas={set.namaPerusahaan} judul="LAPORAN LABA RUGI PER BULAN" periode={`Tahun ${tahun} (pencatatan ${labelBulan(bulanAda[0])} s.d. ${labelBulan(terakhir)})`} satuan="(dalam rupiah)" />
        <div className="overflow-x-auto"><table className="tabel-dokumen">
          <thead><tr><th>Uraian</th>{semua.map((b) => <th key={b} className="num">{labelBulan(b).split(" ")[0]}</th>)}<th className="num">Jumlah</th></tr></thead>
          <tbody>
            {kelompok.map((kel) => (
              <FragmenKel key={kel} kel={kel} baris={[...akun.entries()].filter(([, v]) => v.kel === kel)} n={semua.length} nilai={nilai} jumlah={(i) => jumlahKel(kel, i)} />
            ))}
            <tr className="tot"><td>LABA (RUGI) BERSIH</td>{semua.map((_, i) => <td key={i} className="num ganda">{rupiah(laba(i))}</td>)}<td className="num ganda">{rupiah(total(laba))}</td></tr>
          </tbody>
        </table></div>
        <p className="mt-2 text-xs text-ink-soft">
          Catatan: bulan yang belum berjurnal ditampilkan 0
          {semua.some((b) => b < BULAN_MULAI) ? `; ${KETERANGAN_BULAN_KOSONG.BELUM_OPERASIONAL.toLowerCase()} untuk bulan sebelum ${labelBulan(BULAN_MULAI)}` : ""}
          {semua.some((b) => statusBulan(b) === "BELUM_BERLANGSUNG") ? `; ${KETERANGAN_BULAN_KOSONG.BELUM_BERLANGSUNG.toLowerCase()} untuk bulan setelah bulan berjalan` : ""}.
          {tahun > TAHUN_AWAL ? " Tahun sebelumnya yang belum ditutup buku (Pengaturan › Tutup Buku) masih terjumlah di laba pada Neraca." : ""}
        </p>
      </section>
      <section className="break-before-page border-t border-dashed border-line pt-10">
        <JudulDokumen entitas={set.namaPerusahaan} judul="LAPORAN POSISI KEUANGAN (NERACA)" periode={`Per akhir ${labelBulan(terakhir)}`} />
        <table className="tabel-dokumen">
          <thead><tr><th>Uraian</th><th className="num">Jumlah</th></tr></thead>
          <tbody>
            {([["ASET", nr.aset], ["LIABILITAS", nr.liabilitas], ["EKUITAS", nr.ekuitas]] as const).map(([judul, rows]) => (
              <FragmenNeraca key={judul} judul={judul} rows={[...rows]} tambahan={judul === "EKUITAS" ? { nama: "Laba (Rugi) Tahun Berjalan", akhir: nr.labaBerjalanAkhir } : undefined} />
            ))}
            <tr className="tot"><td>TOTAL ASET</td><td className="num ganda">{rupiah(nr.totalAset)}</td></tr>
            <tr className="tot"><td>TOTAL LIABILITAS DAN EKUITAS</td><td className="num ganda">{rupiah(nr.totalLiabilitas + nr.totalEkuitas)}</td></tr>
            <tr className="text-xs italic text-ink-soft"><td>Selisih (harus 0)</td><td className="num">{rupiah(nr.selisih)}</td></tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}

function FragmenKel({ kel, baris, n, nilai, jumlah }: { kel: string; baris: [string, { nama: string; kel: string }][]; n: number; nilai: (k: string, i: number) => number; jumlah: (i: number) => number }) {
  const idx = Array.from({ length: n }, (_, i) => i);
  return (
    <>
      <tr className="sec"><td colSpan={n + 2}>{kel.toUpperCase()}</td></tr>
      {baris.map(([kode, v]) => (
        <tr key={kode} className="line"><td>{/^\d-/.test(kode) && <span className="kode">{kode}</span>}{v.nama}</td>
          {idx.map((i) => <td key={i} className="num">{rupiah(nilai(kode, i))}</td>)}<td className="num">{rupiah(idx.reduce((t, i) => t + nilai(kode, i), 0))}</td></tr>
      ))}
      <tr className="sub"><td>Total {kel}</td>{idx.map((i) => <td key={i} className="num garis">{rupiah(jumlah(i))}</td>)}<td className="num garis">{rupiah(idx.reduce((t, i) => t + jumlah(i), 0))}</td></tr>
    </>
  );
}

function FragmenNeraca({ judul, rows, tambahan }: { judul: string; rows: { kode: string; nama: string; akhir: number }[]; tambahan?: { nama: string; akhir: number } }) {
  return (
    <>
      <tr className="sec"><td colSpan={2}>{judul}</td></tr>
      {rows.map((r) => <tr key={r.kode} className="line"><td><span className="kode">{r.kode}</span>{r.nama}</td><td className="num">{rupiah(r.akhir)}</td></tr>)}
      {tambahan && <tr className="line"><td>{tambahan.nama}</td><td className="num">{rupiah(tambahan.akhir)}</td></tr>}
    </>
  );
}

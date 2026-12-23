import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AppShell, SectionCard, StatTile, BarisKosong } from "@/components/ui/Shell";
import PilihBulan from "@/components/PilihBulan";
import { TambahJurnalUmum } from "@/components/JurnalUmumForm";
import Ikon from "@/components/ui/Ikon";
import { resolveCompany, liniAktif } from "@/lib/company";
import { muatPeran, type Peran } from "@/lib/peran";
import { neraca, type BarisNeraca } from "@/lib/laporan";
import { labelBulan, statusBulan } from "@/lib/periode";
import { bulanDipilih } from "@/lib/bulan-bawaan";
import { rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

// Halaman rinci tiap akun neraca (bila ada), menurut peran akunnya.
const RINCIAN_PERAN: [Peran, string][] = [
  ["KAS", "/kas-bank"], ["PERSEDIAAN", "/persediaan"], ["PIUTANG", "/piutang"], ["PDP", "/piutang?tab=kertas"], ["ASET_TETAP", "/aset"], ["AKUM_SUSUT", "/aset"],
  ["UTANG_PINJAMAN", "/hutang"], ["UANG_MUKA", "/piutang?tab=kertas"], ["UTANG_PPN", "/faktur"], ["MODAL_DISETOR", "/ekuitas"], ["MODAL_PEMILIK", "/ekuitas"], ["LABA_DITAHAN", "/ekuitas"],
];

type Grup = { judul: string; cocok: (kode: string) => boolean };
/** Kelompok tampilan; aset tetap dan sewa dikenali dari perannya. */
function susunKelompok(tetap: Set<string>, sewa: Set<string>) {
  return {
    aset: {
      judul: "Aset", total: "TOTAL ASET", catatan: "Sewa dibayar di muka belum dipilah antara bagian lancar dan tidak lancar.",
      grup: [
        { judul: "ASET LANCAR", cocok: (k: string) => !tetap.has(k) && !sewa.has(k) },
        { judul: "SEWA DIBAYAR DI MUKA", cocok: (k: string) => sewa.has(k) },
        { judul: "ASET TIDAK LANCAR", cocok: (k: string) => tetap.has(k) },
      ] as Grup[],
    },
    liabilitas: {
      judul: "Liabilitas", total: "TOTAL LIABILITAS", catatan: "Semua dianggap jangka pendek. Pinjaman berjangka lebih dari 12 bulan belum dipisah.",
      grup: [{ judul: "LIABILITAS JANGKA PENDEK", cocok: () => true }] as Grup[],
    },
    ekuitas: {
      judul: "Ekuitas", total: "TOTAL EKUITAS", catatan: "Setoran modal dan prive dicatat lewat transaksi atau Jurnal Umum.",
      grup: [{ judul: "EKUITAS", cocok: () => true }] as Grup[],
    },
  };
}

// Ringkasan satu sisi neraca: saldo tiap akun dihitung dari jurnal (fungsi yang sama dengan Neraca di Laporan Keuangan).
export default async function Ringkasan({ params, searchParams }: { params: Promise<{ kelompok: string }>; searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const [{ kelompok }, p] = await Promise.all([params, searchParams]);
  if (!["aset", "liabilitas", "ekuitas"].includes(kelompok)) notFound();
  const jenis = kelompok as "aset" | "liabilitas" | "ekuitas";
  const company = await resolveCompany(p.company);
  const [P, lini] = await Promise.all([muatPeran(prisma), liniAktif()]);
  const ids = company.semua ? lini.map((c) => c.id) : [company.id];
  const akunPeran = (r: Peran) => ids.map((id) => P.cari(r, id)).filter((x): x is string => !!x);
  const info = susunKelompok(new Set([...akunPeran("ASET_TETAP"), ...akunPeran("AKUM_SUSUT")]), new Set(akunPeran("SEWA_DIMUKA")))[jenis];
  const RINCIAN: Record<string, string> = {};
  for (const [r, h] of RINCIAN_PERAN) for (const k of akunPeran(r)) RINCIAN[k] ??= h;
  const AKUN_MENUNGGU = [...akunPeran("TUNGGU_KELUAR"), ...akunPeran("TUNGGU_MASUK")];
  const utangPpn = akunPeran("UTANG_PPN");
  const bulan = await bulanDipilih(p.bulan);
  const aktif = statusBulan(bulan) === "AKTIF";
  // Bulan sebelum operasional / belum berlangsung: nol, sama dengan Laporan Keuangan (1900-01 tidak punya jurnal).
  const nr = await neraca(aktif ? bulan : "1900-01", company.id);
  const baris: BarisNeraca[] = nr[jenis];
  const akhir = jenis === "aset" ? nr.totalAset : jenis === "liabilitas" ? nr.totalLiabilitas : nr.totalEkuitas;
  const awal = jenis === "aset" ? nr.totalAsetAwal : jenis === "liabilitas" ? nr.totalLiabilitasAwal : nr.totalEkuitasAwal;
  const menunggu = baris.filter((b) => AKUN_MENUNGGU.includes(b.kode) && b.akhir !== 0);
  const ppnLebihBayar = baris.find((b) => utangPpn.includes(b.kode) && b.akhir < 0);
  const denganCompany = (h: string) => (company.utama ? h : `${h}${h.includes("?") ? "&" : "?"}company=${company.id}`);
  const rincian = (h: string) => denganCompany(`${h}${h.includes("?") ? "&" : "?"}bulan=${bulan}`);
  const banner = "mb-5 flex items-center gap-3 rounded-xl bg-amber-50 px-5 py-3.5 text-sm ring-1 ring-amber-200";
  const selisih = (a: number, b: number) => Math.round((a - b) * 100) / 100;

  return (
    <AppShell aktif={`ringkasan-${jenis}`} judul={`Ringkasan ${info.judul}`} subjudul={`${company.nama}: saldo akun per akhir ${labelBulan(bulan)}, dihitung dari jurnal`}>
      <PilihBulan dasar={`/ringkasan/${jenis}`} bulan={bulan} />
      {menunggu.map((b) => (
        <div key={b.kode} className={banner}>
          <Ikon nama="peringatan" className="h-5 w-5 shrink-0 text-amber-600" />
          <span>Masih ada <b>{rupiah(b.akhir)}</b> di akun {b.kode} {b.nama}. <Link className="font-bold text-brand underline" href={denganCompany("/jurnal-umum?keputusan=KLASIFIKASI&bulan=semua")}>Selesaikan di Jurnal Umum</Link></span>
        </div>
      ))}
      {ppnLebihBayar && (
        <div className={banner}>
          <Ikon nama="peringatan" className="h-5 w-5 shrink-0 text-amber-600" />
          <span>Akun {ppnLebihBayar.kode} bersaldo debit: PPN <b>lebih bayar {rupiah(-ppnLebihBayar.akhir)}</b> (PPN masukan lebih besar dari keluaran), bukan utang.</span>
        </div>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatTile judul={`${info.judul} akhir bulan`} nilai={rupiah(akhir)} nada="biru" ukuran="sedang" catatan={labelBulan(bulan)} />
        <StatTile judul="Awal bulan" nilai={rupiah(awal)} nada="netral" ukuran="sedang" />
        <StatTile judul="Perubahan bulan ini" nilai={rupiah(selisih(akhir, awal))} nada="netral" ukuran="sedang" />
      </div>
      <SectionCard judul={`Rincian ${info.judul}`} ikon="laporan" aksi={jenis !== "ekuitas" && aktif ? <TambahJurnalUmum key={`${company.id}-${bulan}`} liniAwal={company.semua ? "" : company.id} tanggalAwal={`${bulan}-01`} /> : undefined}>
        {baris.length === 0 && !(jenis === "ekuitas" && (nr.labaBerjalanAkhir || nr.labaBerjalanAwal)) ? <BarisKosong pesan="Belum ada saldo. Unggah data di Pengaturan, lalu klik Sinkron." /> : (
          <div className="overflow-x-auto">
            <table className="tabel-rapi w-full min-w-[720px] text-sm">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft"><th>Akun</th><th className="text-right">Awal bulan</th><th className="text-right">Perubahan</th><th className="text-right">Akhir bulan</th><th className="w-[1%]">Rincian</th></tr></thead>
              <tbody>
                {info.grup.flatMap((g) => {
                  const isi = baris.filter((b) => g.cocok(b.kode));
                  if (!isi.length) return [];
                  return [
                    <tr key={g.judul} className="bg-netral-soft/60"><td colSpan={5} className="text-xs font-bold tracking-wide text-ink-soft">{g.judul}</td></tr>,
                    ...isi.map((b) => (
                      <tr key={b.kode} className="border-b border-line/60">
                        <td><span className="mr-2 font-mono text-xs">{b.kode}</span>{b.nama}</td>
                        {[b.awal, selisih(b.akhir, b.awal), b.akhir].map((v, i) => <td key={i} className="text-right tabular-nums">{rupiah(v)}</td>)}
                        <td className="whitespace-nowrap text-right">{RINCIAN[b.kode] ? <Link href={rincian(RINCIAN[b.kode])} className="text-xs font-semibold text-brand hover:underline">Lihat</Link> : <span className="text-ink-soft/60">-</span>}</td>
                      </tr>
                    )),
                  ];
                })}
                {jenis === "ekuitas" && (
                  <tr className="border-b border-line/60">
                    <td>Laba (Rugi) Tahun Berjalan</td>
                    {[nr.labaBerjalanAwal, selisih(nr.labaBerjalanAkhir, nr.labaBerjalanAwal), nr.labaBerjalanAkhir].map((v, i) => <td key={i} className="text-right tabular-nums">{rupiah(v)}</td>)}
                    <td className="text-right"><Link href={rincian("/")} className="text-xs font-semibold text-brand hover:underline">Lihat</Link></td>
                  </tr>
                )}
                <tr className="font-bold">
                  <td>{info.total}</td>
                  {[awal, selisih(akhir, awal), akhir].map((v, i) => <td key={i} className="text-right tabular-nums">{rupiah(v)}</td>)}
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-ink-soft">{info.catatan}{jenis !== "ekuitas" && " Tombol + membuat entri Jurnal Umum; angkanya muncul di sini setelah Sinkron."}</p>
      </SectionCard>
    </AppShell>
  );
}

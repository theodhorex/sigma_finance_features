import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AppShell, SectionCard } from "@/components/ui/Shell";
import Ikon from "@/components/ui/Ikon";
import PilihBulan from "@/components/PilihBulan";
import LaporanBulanan from "@/components/LaporanBulanan";
import LaporanTahunan from "@/components/LaporanTahunan";
import KunciLaporan from "@/components/KunciLaporan";
import CekAkhirBulan from "@/components/CekAkhirBulan";
import CekCompany from "@/components/CekCompany";
import LabaRugiSegmen from "@/components/LabaRugiSegmen";
import GenerateReport from "@/components/GenerateReport";
import TombolSinkron from "@/components/TombolSinkron";
import { resolveCompany, saringJurnal, daftarCompany } from "@/lib/company";
import { BULAN_PENCATATAN, bulanValid, labelBulan, semuaBulan, statusBulan } from "@/lib/periode";

export const dynamic = "force-dynamic";

// Halaman "Laporan Keuangan" (dulu Beranda): Laba Rugi, Neraca, Perubahan Ekuitas, Neraca Saldo, lalu Catatan, per bulan atau setahun.
// Urutan halaman: laporan -> box Status Cek Akhir Bulan (terpisah) -> Kunci laporan dan Generate Report.
export default async function LaporanKeuangan({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const tahunan = p.bulan === "tahun" || p.mode === "tahun";
  // Pemasangan baru: belum ada lini = arahkan ke Pengaturan.
  const adaLini = (await daftarCompany()).length > 0;
  if (!adaLini || (await prisma.akun.count()) === 0) {
    return (
      <AppShell aktif="beranda" judul="Laporan Keuangan" subjudul="Pembukuan belum disiapkan">
        <SectionCard judul="Siapkan perusahaan" ikon="bank">
          <p className="mb-4 text-sm text-ink-soft">Isi identitas perusahaan dan tambahkan lini bisnis untuk mulai mencatat transaksi.</p>
          <Link href="/pasang" className="inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">Buka Panduan Pemasangan</Link>
        </SectionCard>
      </AppShell>
    );
  }
  const company = await resolveCompany(p.company);
  const diUtama = company.utama;
  const satuLini = !company.semua;
  const [ada, periode, tanggalTransaksi] = await Promise.all([
    prisma.jurnal.groupBy({ by: ["periode"], where: { sumber: { not: "SALDO_AWAL" }, ...saringJurnal(company.id) } }),
    prisma.periodeCompany.findMany({ where: company.semua ? {} : { companyId: company.id } }),
    prisma.transaksi.groupBy({ by: ["tanggal"] }),
  ]);

  const bulanAda = BULAN_PENCATATAN.filter((b) => ada.some((x) => x.periode === b));
  const tahun = Number(typeof p.tahun === "string" && /^\d{4}$/.test(p.tahun) ? p.tahun : new Date().getFullYear());
  const bulan = bulanValid(typeof p.bulan === "string" ? p.bulan : undefined) ?? bulanAda[bulanAda.length - 1] ?? BULAN_PENCATATAN[0];
  // Gabungan dianggap terkunci bila semua lini berjurnal terkunci.
  const liniBerjurnal = company.semua ? (await prisma.jurnal.groupBy({ by: ["companyId"] })).map((x) => x.companyId) : [company.id];
  const dataPeriode = new Map(periode.filter((x) => x.status === "TERKUNCI" && (!company.semua || liniBerjurnal.every((id) => periode.some((y) => y.companyId === id && y.bulan === x.bulan && y.status === "TERKUNCI")))).map((x) => [x.bulan, x]));
  const ket = diUtama ? "" : ` ${company.nama}`;
  const kosong = !tahunan && statusBulan(bulan) !== "AKTIF"; // sebelum bulan mulai atau belum berlangsung: laporan nol + keterangan di CALK
  const adaJurnal = tahunan ? bulanAda.some((b) => b.startsWith(`${tahun}-`)) : bulanAda.includes(bulan);
  const pilihan = tahunan ? "tahun" : bulan;
  const label = tahunan ? `Tahunan ${tahun}` : labelBulan(bulan);
  const urlCetak = `${tahunan ? `/cetak/tahunan?tahun=${tahun}` : `/cetak/laporan?bulan=${bulan}`}&company=${company.id}`;
  // Bulan yang disinkronkan tombol Sinkron: bulan terpilih (Bulanan) atau semua bulan terbuka yang punya data (Tahunan).
  const bulanBerdata = BULAN_PENCATATAN.filter((b) => bulanAda.includes(b) || tanggalTransaksi.some((t) => t.tanggal.toISOString().slice(0, 7) === b));
  const terbuka = (b: string) => dataPeriode.get(b)?.status !== "TERKUNCI";
  const bulanSinkron = (tahunan ? bulanBerdata.filter((b) => b.startsWith(`${tahun}-`) && terbuka(b)) : terbuka(bulan) && !kosong ? [bulan] : []).map((b) => ({ kode: b, nama: labelBulan(b) }));
  const belumKunci = bulanAda.filter((b) => dataPeriode.get(b)?.status !== "TERKUNCI");
  const p1 = dataPeriode.get(bulan);

  return (
    <AppShell aktif="beranda" judul="Laporan Keuangan" subjudul="Lihat posisi keuangan dan hasil usaha berdasarkan jurnal.">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-2.5 sm:p-3">
        <PilihBulan dasar="/" bulan={pilihan} bulanDaftar={semuaBulan()} khusus={[{ nilai: "tahun", label: "Tahunan" }]} className="" />
        <TombolSinkron bulan={bulanSinkron} label={label} terkunci={!tahunan && (!terbuka(bulan) || kosong)} />
      </div>

      <div className="space-y-6">
        <SectionCard judul={`Laporan ${label}${ket && ` · ${company.nama}`}`} ikon="laporan">
          {diUtama && !adaJurnal && !kosong ? (
            <div className="rounded-lg bg-canvas px-4 py-5 sm:px-5">
              <h3 className="font-semibold">Belum ada jurnal untuk periode ini</h3>
              <p className="mt-1 text-sm text-ink-soft">Impor transaksi, lalu klik Sinkron untuk menghitung laporan.</p>
              <Link href="/pengaturan?bagian=impor" className="mt-3 inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-brand-deep hover:border-brand">
                <Ikon nama="unggah" className="h-4 w-4" /> Buka Impor Data
              </Link>
            </div>
          ) : tahunan ? <LaporanTahunan companyId={company.id} tahun={tahun} /> : <LaporanBulanan bulan={bulan} denganNeracaSaldo catatanBisaDiedit companyId={company.id} sesudahLabaRugi={company.semua && adaJurnal ? <LabaRugiSegmen bulan={bulan} /> : undefined} />}
        </SectionCard>

        {/* Box terpisah: status cek akhir bulan. */}
        {satuLini && adaJurnal && !tahunan && (
          <SectionCard judul={`Status Cek Akhir Bulan · ${label}${ket && ` · ${company.nama}`}`} ikon="centang" className="no-print">
            {diUtama ? <CekAkhirBulan bulan={bulan} /> : <CekCompany bulan={bulan} companyId={company.id} />}
          </SectionCard>
        )}

        {/* Setelah box status cek: kunci laporan, lalu Generate Report. */}
        {satuLini && adaJurnal && (
          <div className="no-print space-y-4">
            {tahunan ? (
              <div className={`flex items-start gap-3 rounded-xl px-5 py-4 ${belumKunci.length === 0 ? "bg-good-soft" : "bg-amber-50 ring-1 ring-amber-200"}`}>
                <Ikon nama={belumKunci.length === 0 ? "gembok" : "peringatan"} className={`mt-0.5 h-5 w-5 shrink-0 ${belumKunci.length === 0 ? "text-emerald-700" : "text-amber-600"}`} />
                <div className="text-sm">
                  <div className={`font-bold ${belumKunci.length === 0 ? "text-emerald-800" : "text-amber-800"}`}>
                    {belumKunci.length === 0 ? "Semua bulan sudah dikunci" : `${belumKunci.length} bulan belum dikunci: ${belumKunci.map((b) => labelBulan(b).split(" ")[0]).join(", ")}`}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-soft">Kunci dilakukan per bulan: pilih bulannya di dropdown, lalu klik Simpan laporan (kunci).</div>
                </div>
              </div>
            ) : (
              <KunciLaporan bulan={bulan} label={label} company={company.id} terkunci={p1?.status === "TERKUNCI"} dikunciPada={p1?.dikunciPada ? p1.dikunciPada.toISOString() : null} />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <GenerateReport bulan={tahunan ? null : bulan} tahun={tahun} label={label} company={company.id} />
              <Link href={urlCetak} target="_blank" className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold hover:border-brand">
                <Ikon nama="cetak" className="h-4 w-4" /> Halaman cetak
              </Link>
            </div>
          </div>
        )}
        {company.semua && adaJurnal && !tahunan && (
          <div className="no-print"><GenerateReport bulan={bulan} label={label} company={company.id} /></div>
        )}
        {!diUtama && (
          <p className="no-print text-xs text-ink-soft">
            Untuk {company.nama}: Laporan dihitung dari transaksi yang lininya sudah ditentukan; yang belum jelas lininya berstatus Menunggu Lini Bisnis (menu Jurnal Umum, lini utama atau Gabungan).
          </p>
        )}
      </div>
    </AppShell>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SectionCard } from "@/components/ui/Shell";
import TombolPeriode from "@/components/TombolPeriode";
import { liniUtama } from "@/lib/company";
import { BULAN_PENCATATAN, labelBulan, rentang } from "@/lib/periode";

/** Tabel per bulan: jumlah transaksi, jurnal, status kunci, serta tombol Hitung ulang / Kunci. */
export default async function PeriodeCatatan() {
  const utama = await liniUtama();
  const periode = await prisma.periodeCompany.findMany({ where: { companyId: utama.id } });
  const status = new Map(periode.map((p) => [p.bulan, p.status]));
  const baris = await Promise.all(BULAN_PENCATATAN.map(async (bulan) => {
    const { mulai, berikut } = rentang(bulan);
    const dalam = { gte: mulai, lt: berikut };
    const [masuk, keluar, pindah, jurnal] = await Promise.all([
      prisma.transaksi.count({ where: { arah: "MASUK", tanggal: dalam } }),
      prisma.transaksi.count({ where: { arah: "KELUAR", tanggal: dalam } }),
      prisma.transaksi.count({ where: { arah: "PINDAH", tanggal: dalam } }),
      prisma.jurnal.count({ where: { companyId: utama.id, periode: bulan } }),
    ]);
    return { bulan, masuk, keluar, pindah, jurnal, terkunci: status.get(bulan) === "TERKUNCI" };
  }));

  return (
    <SectionCard judul="Periode pencatatan" ikon="kalender">
      <div className="overflow-x-auto">
        <table className="tabel-rapi w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
              <th>Bulan</th><th className="text-right">Pemasukan</th><th className="text-right">Pengeluaran</th>
              <th className="text-right">Pindah Akun</th><th className="text-right">Jurnal</th><th className="text-center">Status</th><th className="text-right">Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((b) => (
              <tr key={b.bulan} className="border-b border-line/60">
                <td className="font-semibold"><Link className="text-brand hover:underline" href={`/?bulan=${b.bulan}`}>{labelBulan(b.bulan)}</Link></td>
                <td className="text-right tabular-nums">{b.masuk}</td><td className="text-right tabular-nums">{b.keluar}</td>
                <td className="text-right tabular-nums">{b.pindah}</td><td className="text-right tabular-nums">{b.jurnal}</td>
                <td className="text-center">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${b.terkunci ? "bg-brand-soft text-brand" : "bg-netral-soft text-ink-soft"}`}>{b.terkunci ? "TERKUNCI" : "TERBUKA"}</span>
                </td>
                <td><TombolPeriode bulan={b.bulan} terkunci={b.terkunci} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-ink-soft">
        <b>Hitung ulang</b> membuat jurnal saldo awal, Pindah Akun, Pemasukan, Pengeluaran, aset dan penyusutan, sewa, serta dana di rekening lain, untuk semua lini. Pengakuan proyek, PPN, dan koreksi ikut dihitung. Jalankan setelah mengimpor data atau mengubah Pengaturan; hasilnya tampil di Laporan Keuangan.
      </p>
    </SectionCard>
  );
}

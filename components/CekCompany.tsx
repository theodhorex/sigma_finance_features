import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { neraca, neracaSaldo } from "@/lib/laporan";
import { rentang } from "@/lib/periode";
import { rupiah } from "@/lib/format";
import { hitungHpp } from "@/lib/persediaan";
import { muatLini } from "@/lib/company";
import { muatPeran, type Peran } from "@/lib/peran";

/** Cek akhir bulan untuk lini selain lini utama (versi ringkas). */
export default async function CekCompany({ bulan, companyId }: { bulan: string; companyId: string }) {
  const { mulai, berikut } = rentang(bulan);
  const [P, lini] = await Promise.all([muatPeran(prisma), muatLini(prisma)]);
  const info = lini.find((c) => c.id === companyId);
  const [ns, nr, tertahan, belumProses] = await Promise.all([
    neracaSaldo(bulan, companyId), neraca(bulan, companyId),
    prisma.transaksi.count({ where: { tanggal: { gte: mulai, lt: berikut }, companyStatus: "TERTAHAN", keputusan: { not: "INPUT" } } }),
    prisma.transaksi.count({ where: { tanggal: { gte: mulai, lt: berikut }, keputusan: null, arah: { in: ["MASUK", "KELUAR"] } } }),
  ]);
  const saldo = (peran: Peran) => { const b = ns.baris.find((x) => x.kode === P.cari(peran, companyId)); return b ? b.akhirD - b.akhirK : 0; };
  const saldoKas = saldo("KAS");
  const saldoPersediaan = saldo("PERSEDIAAN");
  const hpp = info?.fiturPersediaan ? await hitungHpp(prisma, companyId) : null;
  const notaBelum = hpp ? await prisma.notaPembelian.count({ where: { companyId, transaksiId: null, tanggal: { gte: mulai, lt: berikut } } }) : 0;
  const kurang = hpp?.peringatan.filter((p) => p.startsWith("Stok")).length ?? 0;
  const t = ns.total;
  const baris: { nama: string; ok: boolean; ket: string }[] = [
    { nama: "Neraca Saldo seimbang", ok: Math.abs(t.akhirD - t.akhirK) < 0.01 && Math.abs(t.mutD - t.mutK) < 0.01, ket: `Debit ${rupiah(t.akhirD)} = Kredit ${rupiah(t.akhirK)}` },
    { nama: "Neraca seimbang", ok: Math.abs(nr.selisih) < 0.01, ket: `Selisih ${rupiah(nr.selisih)}` },
    { nama: "Tidak ada transaksi Menunggu Lini Bisnis (lini bisnis belum jelas)", ok: tertahan === 0, ket: tertahan === 0 ? "Kosong" : `${tertahan} transaksi menunggu` },
    { nama: "Semua transaksi sudah diproses", ok: belumProses === 0, ket: belumProses === 0 ? "Semua sudah" : `${belumProses} belum diproses: klik Sinkron` },
    { nama: "Saldo Kas dan Bank Rekening Lain tidak negatif", ok: saldoKas >= -0.01, ket: `Saldo akhir ${rupiah(saldoKas)}${saldoKas < 0 ? " (isi Saldo Awal di Pengaturan bila ada saldo sebelum bulan mulai)" : ""}` },
    { nama: "Saldo Persediaan tidak negatif", ok: saldoPersediaan >= -0.01, ket: `Saldo akhir ${rupiah(saldoPersediaan)}${saldoPersediaan < 0 ? " (HPP melebihi pembelian: lengkapi nota pembelian)" : ""}` },
    ...(hpp ? [{ nama: "Semua Nota Pembelian bulan ini sudah cocok dengan transaksi", ok: notaBelum === 0, ket: notaBelum === 0 ? "Semua cocok" : `${notaBelum} nota belum cocok (nominal dan tanggal harus sama; lihat menu Persediaan)` }] : []),
    ...(hpp ? [{ nama: "Stok semua produk mencukupi untuk penjualan", ok: kurang === 0, ket: kurang === 0 ? "Semua cukup" : `${kurang} produk stoknya kurang (lihat menu Persediaan)` }] : []),
  ];
  const aman = baris.every((b) => b.ok);
  return (
    <div>
      <div className={`mb-3 inline-block rounded-full px-3 py-1 text-xs font-bold ${aman ? "bg-good-soft text-emerald-700" : "bg-amber-100 text-amber-800"}`}>{aman ? "AMAN DIKUNCI" : "BELUM AMAN"}</div>
      <ul className="space-y-2 text-sm">
        {baris.map((b) => (
          <li key={b.nama} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-2">
            <span><span className={`mr-2 font-bold ${b.ok ? "text-emerald-600" : "text-red-600"}`}>{b.ok ? "✓" : "✗"}</span>{b.nama}</span>
            <span className="text-xs text-ink-soft">{b.ket}</span>
          </li>
        ))}
      </ul>
      {tertahan > 0 && <p className="mt-3 text-xs"><Link className="font-semibold text-brand underline" href={`/jurnal-umum?keputusan=COMPANY&bulan=${bulan}&company=${companyId}`}>Selesaikan di menu Jurnal Umum</Link></p>}
    </div>
  );
}

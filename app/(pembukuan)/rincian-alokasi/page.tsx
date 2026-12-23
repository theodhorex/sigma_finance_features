import Link from "next/link";
import { AppShell, SectionCard, BarisKosong } from "@/components/ui/Shell";
import { barisSegmen, pecah } from "@/lib/segmen";
import { daftarCompany } from "@/lib/company";
import { BULAN_PENCATATAN, bulanValid, formatTanggalId, labelBulan } from "@/lib/periode";
import { rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

// Rincian angka "dari alokasi" pada Laba Rugi per lini: tiap baris jurnal beserta transaksi sumbernya.
export default async function RincianAlokasi({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const bulan = bulanValid(typeof p.bulan === "string" ? p.bulan : undefined) ?? BULAN_PENCATATAN[0];
  const jenis = p.jenis === "pendapatan" ? "pendapatan" : "beban";
  const lini = (await daftarCompany()).find((c) => c.id === p.lini);
  const rows = (await barisSegmen([bulan], typeof p.lini === "string" ? p.lini : ""))
    .map((r) => ({ r, x: pecah(r) }))
    .filter(({ x }) => x.dariAlokasi !== 0 && !x.hpp && x.pendapatan === (jenis === "pendapatan"));
  const total = rows.reduce((t, { x }) => t + x.dariAlokasi, 0);
  const nama = lini?.nama ?? String(p.lini ?? "");
  return (
    <AppShell aktif="beranda" judul="Rincian alokasi" subjudul={`${nama}: ${jenis} dari alokasi, ${labelBulan(bulan)}`}>
      <SectionCard judul={`${rows.length} baris, total Rp ${rupiah(total)}`} ikon="laporan">
        <p className="mb-4 text-sm"><Link className="font-semibold text-brand underline" href={`/?bulan=${bulan}&company=all`}>Kembali ke Laporan Gabungan</Link></p>
        {rows.length === 0 ? <BarisKosong pesan="Tidak ada baris alokasi." /> : (
          <div className="overflow-x-auto">
            <table className="tabel-rapi w-full min-w-[900px] text-sm">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft"><th>Tanggal</th><th>No jurnal</th><th>Uraian</th><th>Akun</th><th>Aturan / sumber</th><th className="text-right">Bagian lini ini</th><th></th></tr></thead>
              <tbody>
                {rows.map(({ r, x }, i) => {
                  const dariTransaksi = r.jurnal.sumber === "PEMASUKAN" || r.jurnal.sumber === "PENGELUARAN" || r.jurnal.sumber === "KOREKSI";
                  return (
                    <tr key={i} className="border-b border-line/60">
                      <td className="whitespace-nowrap tabular-nums">{formatTanggalId(r.jurnal.tanggal)}</td>
                      <td className="text-xs">{r.jurnal.nomor}</td>
                      <td>{r.jurnal.uraian}</td>
                      <td className="text-xs"><span className="font-mono">{r.akunKode}</span> {r.akun.nama}</td>
                      <td className="text-xs">{r.jurnal.alokasi ?? "-"}</td>
                      <td className="text-right tabular-nums">{rupiah(x.dariAlokasi)}</td>
                      <td className="text-right">{dariTransaksi && <Link className="text-xs font-semibold text-brand hover:underline" href={`/jurnal-umum?bulan=${bulan}&company=all`}>Jurnal Umum</Link>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </AppShell>
  );
}

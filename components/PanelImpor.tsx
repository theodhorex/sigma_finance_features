import { prisma } from "@/lib/prisma";
import { SectionCard, BarisKosong } from "@/components/ui/Shell";
import ImporClient from "@/components/ImporClient";
import KetikManual from "@/components/KetikManual";
import { MEDAN_TRANSAKSI } from "@/lib/impor-umum";
import HapusBatch from "@/components/HapusBatch";
import PeriodeCatatan from "@/components/PeriodeCatatan";

/** Isi sub-menu Pengaturan > Impor Data: unggah atau ketik transaksi, status periode (hitung ulang / kunci), riwayat impor. */
export default async function PanelImpor() {
  const [batches, kategori, rekening, proyek, manual] = await Promise.all([
    prisma.importBatch.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.kamusKategori.findMany({ orderBy: { nama: "asc" }, select: { arah: true, nama: true } }),
    prisma.rekening.findMany({ orderBy: { nama: "asc" }, select: { nama: true } }),
    prisma.proyek.findMany({ orderBy: { nama: "asc" }, select: { nama: true } }),
    prisma.transaksi.findMany({ where: { batch: { hashBerkas: { startsWith: "manual:" } } }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const terbaru = manual.map((t) => ({ id: t.id, tanggal: t.tanggal.toISOString().slice(0, 10), jenis: t.arah === "MASUK" ? "Masuk" : t.arah === "KELUAR" ? "Keluar" : "Pindah", uraian: t.uraian, kategori: t.kategori ?? "", rekening: t.rekeningKe ? `${t.rekening} → ${t.rekeningKe}` : t.rekening, nominal: Number(t.nominal) }));
  return (
      <div className="space-y-6">
        <SectionCard judul="Unggah file" ikon="unggah"><ImporClient medan={MEDAN_TRANSAKSI.map(({ id, label, wajib }) => ({ id, label, wajib }))} /></SectionCard>
        <SectionCard judul="Ketik manual" ikon="dokumen"><KetikManual kategori={kategori} rekening={rekening.map((r) => r.nama)} proyek={proyek.map((x) => x.nama)} terbaru={terbaru} /></SectionCard>
        <PeriodeCatatan />
        <SectionCard judul="Riwayat impor" ikon="dokumen">
          {batches.length === 0 ? <BarisKosong pesan="Belum ada file yang diimpor." /> : (
            <div className="overflow-x-auto">
              <table className="tabel-rapi w-full min-w-[640px] text-sm">
                <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
                  <th className="py-2">File</th><th>Jenis</th><th>Periode</th><th className="text-right">Tersimpan</th><th className="text-right">Ditolak</th><th></th>
                </tr></thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id} className="border-b border-line/60">
                      <td className="py-2.5">{b.namaFile}</td><td>{b.arah}</td><td>{b.periode ?? "-"}</td>
                      <td className="text-right tabular-nums">{b.berhasil}</td><td className="text-right tabular-nums">{b.gagal}</td>
                      <td className="text-right"><HapusBatch id={b.id} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
  );
}

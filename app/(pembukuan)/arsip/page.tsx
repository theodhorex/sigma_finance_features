import { prisma } from "@/lib/prisma";
import { AppShell, SectionCard, BarisKosong } from "@/components/ui/Shell";
import FilterArsip from "@/components/FilterArsip";
import TabelArsip, { type BarisArsip } from "@/components/TabelArsip";
import { JENIS, type JenisLaporan } from "@/lib/generate";
import { BULAN_PENCATATAN, labelBulan } from "@/lib/periode";

export const dynamic = "force-dynamic";

const waktu = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

// Report Archive: semua dokumen hasil Generate Report, dikelompokkan per jenis dokumen, terbaru di atas (menurut tanggal pembuatan).
// Filter dropdown Bulan dan Tahun menyaring menurut periode laporan.
export default async function ReportArchive({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const tahun = typeof p.tahun === "string" && /^\d{4}$/.test(p.tahun) ? p.tahun : "";
  const bln = typeof p.bulan === "string" && /^(0[1-9]|1[0-2])$/.test(p.bulan) ? p.bulan : "";

  const semua = await prisma.arsipLaporan.findMany({ orderBy: { createdAt: "desc" } });
  const tahunTersedia = [...new Set([...BULAN_PENCATATAN, ...semua.map((a) => a.bulan)].map((b) => b.slice(0, 4)))].sort();
  const cocok = semua.filter((a) => (!tahun || a.bulan.startsWith(tahun)) && (!bln || a.bulan.slice(5) === bln));
  const baris = (jenis: JenisLaporan): BarisArsip[] => cocok.filter((a) => a.jenis === jenis).map((a) => ({
    id: a.id, nama: a.namaFile, format: a.format, periode: a.bulan.length === 4 ? `Tahun ${a.bulan}` : labelBulan(a.bulan), dibuat: waktu.format(a.createdAt), ukuran: a.ukuran, terkunci: a.terkunci,
  }));

  return (
    <AppShell aktif="arsip" judul="Arsip Laporan" subjudul="Laporan yang sudah dibuat, dikelompokkan menurut jenis dan tanggal.">
      <FilterArsip tahun={tahun} bulan={bln} tahunTersedia={tahunTersedia} />
      <div className="space-y-6">
        {(Object.keys(JENIS) as JenisLaporan[]).map((j) => {
          const b = baris(j);
          return (
            <SectionCard key={j} judul={`${JENIS[j]} (${b.length})`} ikon={j === "BUKU_BESAR" ? "dokumen" : "laporan"}>
              {b.length === 0
                ? <BarisKosong pesan={semua.some((a) => a.jenis === j) ? "Tidak ada dokumen untuk bulan dan tahun yang dipilih." : `Belum ada ${JENIS[j]} yang digenerate. Buka menu Laporan Keuangan, lalu klik Generate Report.`} />
                : <TabelArsip baris={b} />}
            </SectionCard>
          );
        })}
      </div>
    </AppShell>
  );
}

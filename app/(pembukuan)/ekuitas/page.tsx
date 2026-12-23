import { AppShell, SectionCard } from "@/components/ui/Shell";
import PilihBulan from "@/components/PilihBulan";
import TabelPerubahanEkuitas from "@/components/TabelPerubahanEkuitas";
import { resolveCompany } from "@/lib/company";
import { perubahanEkuitas } from "@/lib/laporan";
import { labelBulan, statusBulan } from "@/lib/periode";
import { bulanDipilih } from "@/lib/bulan-bawaan";

export const dynamic = "force-dynamic";

export default async function HalamanEkuitas({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const company = await resolveCompany(p.company);
  const bulan = await bulanDipilih(p.bulan);
  const pe = await perubahanEkuitas(statusBulan(bulan) === "AKTIF" ? bulan : "1900-01", company.id);
  return (
    <AppShell aktif="ekuitas" judul="Perubahan Ekuitas" subjudul={`${company.nama}: ${labelBulan(bulan)}, angka yang sama dengan Laporan Keuangan`}>
      <PilihBulan dasar="/ekuitas" bulan={bulan} />
      <SectionCard judul={`Perubahan Ekuitas ${labelBulan(bulan)}`} ikon="laporan">
        <TabelPerubahanEkuitas pe={pe} />
      </SectionCard>
    </AppShell>
  );
}

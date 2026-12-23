import LaporanTahunan from "@/components/LaporanTahunan";
import { resolveCompany } from "@/lib/company";

export const dynamic = "force-dynamic";

// Tahunan memuat banyak kolom bulan: dicetak A4 lanskap dengan huruf lebih kecil.
export default async function CetakTahunan({ searchParams }: { searchParams: Promise<{ tahun?: string; company?: string }> }) {
  const { tahun, company: nilai } = await searchParams;
  const company = await resolveCompany(nilai);
  return (
    <main className="mx-auto max-w-[1400px] bg-white p-4 text-[11px] text-black [&_td:first-child]:whitespace-nowrap">
      <style>{"@page { size: A4 landscape; margin: 10mm; }"}</style>
      <LaporanTahunan companyId={company.id} tahun={/^\d{4}$/.test(tahun ?? "") ? Number(tahun) : new Date().getFullYear()} />
    </main>
  );
}

import LaporanBulanan from "@/components/LaporanBulanan";
import { BULAN_PENCATATAN, bulanValid } from "@/lib/periode";
import { resolveCompany } from "@/lib/company";

export const dynamic = "force-dynamic";

// Halaman cetak polos (tanpa menu): dipakai tombol "Halaman cetak" dan pembuat PDF.
export default async function CetakLaporan({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const bulan = bulanValid(typeof p.bulan === "string" ? p.bulan : undefined) ?? BULAN_PENCATATAN[0];
  const company = await resolveCompany(p.company);
  return <main className="mx-auto max-w-[900px] bg-white p-6 text-black"><LaporanBulanan bulan={bulan} companyId={company.id} /></main>;
}

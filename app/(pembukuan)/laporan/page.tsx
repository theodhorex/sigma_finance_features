import { redirect } from "next/navigation";

// Laporan kini ada di Laporan Keuangan. Tautan lama diarahkan ke sana.
export default async function LaporanLama({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  redirect(typeof p.bulan === "string" ? `/?bulan=${encodeURIComponent(p.bulan)}` : "/");
}

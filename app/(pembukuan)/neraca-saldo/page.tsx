import { redirect } from "next/navigation";

// Neraca Saldo kini ada di Laporan Keuangan (di bawah laporan). Tautan lama diarahkan ke sana.
export default async function NeracaSaldoLama({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  redirect(typeof p.bulan === "string" ? `/?bulan=${encodeURIComponent(p.bulan)}` : "/");
}

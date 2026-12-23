import { redirect } from "next/navigation";

// Transaksi digabung ke Jurnal Umum. Tautan lama diarahkan ke sana beserta filternya.
export default async function Transaksi({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === "string") u.set(k, v);
  redirect(u.size ? `/jurnal-umum?${u}` : "/jurnal-umum");
}

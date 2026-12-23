import { redirect } from "next/navigation";

// Menu "Proyek" berganti nama menjadi "Piutang" (/piutang). Tautan lama diarahkan ke sana.
export default async function ProyekLama({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (typeof v === "string") u.set(k, v);
  redirect(`/piutang${u.size ? `?${u.toString()}` : ""}`);
}

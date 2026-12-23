import Link from "next/link";
import { AppShell, SectionCard } from "@/components/ui/Shell";
import FormPasang from "@/components/FormPasang";
import { daftarPeriksa } from "@/lib/pasang";
import { penggunaSaatIni } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HalamanPasang() {
  const [{ kosong, langkah }, akun] = await Promise.all([daftarPeriksa(), penggunaSaatIni()]);
  return (
    <AppShell aktif="pengaturan" judul="Panduan Pasang Awal" subjudul="Siapkan pembukuan perusahaan dari web, tanpa terminal">
      {akun?.peran !== "ADMIN" ? <p className="rounded-lg bg-netral-soft px-4 py-3 text-sm">Pemasangan awal dilakukan oleh admin.</p> : (
        <div className="space-y-6">
          {kosong && <SectionCard judul="1. Perusahaan dan lini bisnis" ikon="bank"><FormPasang /></SectionCard>}
          <SectionCard judul={kosong ? "2. Sesudahnya" : "Daftar periksa"} ikon="review">
            <ul className="space-y-2">
              {langkah.map((l) => (
                <li key={l.judul} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
                  <div>
                    <div className="text-sm font-bold">{l.selesai ? "✓ " : "○ "}{l.judul}{l.wajib && !l.selesai ? " (wajib)" : ""}</div>
                    <div className="text-xs text-ink-soft">{l.keterangan}</div>
                  </div>
                  {!kosong && <Link href={l.href} className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold hover:border-brand">Buka</Link>}
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      )}
    </AppShell>
  );
}

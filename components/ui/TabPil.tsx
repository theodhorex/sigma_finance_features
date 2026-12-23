import Link from "next/link";
import Ikon, { type NamaIkon } from "@/components/ui/Ikon";

export type ItemTab = { id: string; label: string; href: string; ikon?: NamaIkon };

/** Tab dalam satu halaman (mis. Faktur Keluaran | Faktur Masukan): bergaya garis bawah, supaya berbeda dari baris menu utama. */
export default function TabPil({ item, aktif }: { item: ItemTab[]; aktif: string }) {
  return (
    <nav aria-label="Tab halaman" className="no-print mb-5 flex flex-wrap gap-x-6 gap-y-1 border-b border-line">
      {item.map((t) => {
        const ini = t.id === aktif;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={ini ? "page" : undefined}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 pt-1 text-sm font-semibold transition-colors ${
              ini ? "border-brand text-brand" : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {t.ikon && <Ikon nama={t.ikon} className="h-[18px] w-[18px]" />}
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

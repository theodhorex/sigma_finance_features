import { Suspense, type ReactNode } from "react";
import Ikon, { type NamaIkon } from "@/components/ui/Ikon";
import PilihCompany from "@/components/PilihCompany";
import GerbangCompany from "@/components/GerbangCompany";

type MenuAktif = "beranda" | "jurnal-umum" | "ringkasan-aset" | "kas-bank" | "piutang" | "persediaan" | "aset" | "ringkasan-liabilitas" | "hutang" | "faktur" | "ringkasan-ekuitas" | "ekuitas" | "arsip" | "pengaturan";

const MENU_DENGAN_BULAN = new Set<MenuAktif>(["beranda", "jurnal-umum", "ringkasan-aset", "ringkasan-liabilitas", "ringkasan-ekuitas", "ekuitas", "aset", "faktur", "hutang", "piutang"]);

export function AppShell({
  aktif, judul, subjudul, children,
}: {
  aktif: MenuAktif;
  judul: string;
  subjudul: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{judul}</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">{subjudul}</p>
        </div>
        {!MENU_DENGAN_BULAN.has(aktif) && <Suspense fallback={null}><PilihCompany /></Suspense>}
      </header>
      <div className="mt-5 min-w-0">
        <Suspense fallback={null}><GerbangCompany menu={aktif}>{children}</GerbangCompany></Suspense>
      </div>
    </>
  );
}

export function SectionCard({
  judul,
  ikon,
  aksi,
  className = "",
  children,
}: {
  judul?: string;
  ikon?: NamaIkon;
  aksi?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const adaHeader = Boolean(judul || aksi);

  return (
    // overflow-hidden supaya garis pemisah header bisa selebar kartu tanpa
    // melewati sudut membulatnya.
    <section className={`overflow-hidden rounded-card border border-line bg-surface ${className}`}>
      {adaHeader && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5">
            {judul ? (
              <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-ink">
                {ikon && <Ikon nama={ikon} className="h-5 w-5 shrink-0 text-brand" />}
                {judul}
              </h2>
            ) : (
              <span />
            )}
            {aksi}
          </div>
          {/* Garis rambut selebar kartu — pemisah header dan isi, seperti kartu SIGMA. */}
          <div className="border-b border-line" />
        </>
      )}
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

export type NadaTile = "netral" | "biru" | "hijau" | "merah";

const NADA: Record<NadaTile, string> = {
  netral: "bg-netral-soft",
  biru: "bg-brand-soft",
  hijau: "bg-good-soft",
  merah: "bg-bad-soft",
};

// SIGMA mewarnai angkanya sesuai nada tile, bukan selalu gelap — jadi satu
// deret tile langsung terbaca: TOTAL netral, MASUK merah, SELESAI hijau.
const WARNA_ANGKA: Record<NadaTile, string> = {
  netral: "text-ink",
  biru: "text-brand",
  hijau: "text-emerald-600",
  merah: "text-red-600",
};

export function StatTile({
  judul,
  nilai,
  nada = "netral",
  ukuran = "besar",
  ikon,
  catatan,
}: {
  judul: string;
  nilai: string;
  nada?: NadaTile;
  ukuran?: "besar" | "sedang";
  ikon?: NamaIkon;
  catatan?: string;
}) {
  return (
    <article className={`min-w-0 rounded-xl px-4 py-4 ${NADA[nada]}`}>
      <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-soft">
        {ikon && <Ikon nama={ikon} className="h-4 w-4 shrink-0" />}
        {judul}
      </div>
      <div className={`mt-1.5 break-words font-bold leading-tight tracking-tight tabular-nums ${WARNA_ANGKA[nada]} ${ukuran === "besar" ? "text-2xl sm:text-3xl" : "text-xl"}`}>
        {nilai}
      </div>
      {catatan && <div className="mt-1 text-xs text-ink-soft">{catatan}</div>}
    </article>
  );
}

export function BarisKosong({ pesan }: { pesan: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-canvas px-4 py-12 text-center text-sm text-ink-soft">
      {pesan}
    </div>
  );
}

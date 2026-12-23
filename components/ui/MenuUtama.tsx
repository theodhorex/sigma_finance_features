"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import Ikon, { type NamaIkon } from "@/components/ui/Ikon";
import { useLini } from "@/components/LiniContext";

export type SubMenu = { id: string; label: string; href: string; ikon: NamaIkon };
export type ItemMenu = { id: string; label: string; ikon: NamaIkon; href?: string; anak?: SubMenu[] };

export default function MenuUtama({
  item, label, jumlahPerluReview = 0, sekunder = false,
}: { item: ItemMenu[]; label: string; jumlahPerluReview?: number; sekunder?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const pemicu = useRef<HTMLButtonElement>(null);
  const pemicuPonsel = useRef<HTMLButtonElement>(null);
  const id = useId();
  const path = usePathname();
  const query = useSearchParams();
  const { utamaId } = useLini();
  const company = query.get("company");
  const lokasi = `${path}?${query}`;
  const [grupTerbuka, setGrupTerbuka] = useState<{ id: string; lokasi: string } | null>(null);
  const [ponselTerbuka, setPonselTerbuka] = useState<string | null>(null);
  const grup = grupTerbuka?.lokasi === lokasi ? grupTerbuka.id : null;
  const ponsel = ponselTerbuka === lokasi;

  function href(tujuan: string) {
    if (!company || company === utamaId) return tujuan;
    return `${tujuan}${tujuan.includes("?") ? "&" : "?"}company=${encodeURIComponent(company)}`;
  }

  function aktif(tujuan: string) {
    const [jalur, parameter] = tujuan.split("?");
    if (jalur === "/" && path === "/rincian-alokasi") return true;
    if (jalur === "/pengaturan" && !parameter && path === "/pasang") return true;
    if (jalur !== path) return false;
    const tujuanQuery = new URLSearchParams(parameter);
    if (jalur === "/piutang") return (tujuanQuery.get("tab") === "kertas") === (query.get("tab") === "kertas");
    if (tujuanQuery.has("bagian")) return tujuanQuery.get("bagian") === (query.get("bagian") ?? "akun");
    return true;
  }

  function tutup() {
    setGrupTerbuka(null);
    setPonselTerbuka(null);
  }

  useEffect(() => {
    if (!grup && !ponsel) return;
    function interaksiLuar(e: Event) {
      if (!ref.current?.contains(e.target as Node)) tutup();
    }
    document.addEventListener("pointerdown", interaksiLuar);
    document.addEventListener("focusin", interaksiLuar);
    return () => {
      document.removeEventListener("pointerdown", interaksiLuar);
      document.removeEventListener("focusin", interaksiLuar);
    };
  }, [grup, ponsel]);

  const indukAktif = item.find((m) => m.href ? aktif(m.href) : m.anak?.some((s) => aktif(s.href)));
  const anakAktif = indukAktif?.anak?.find((s) => aktif(s.href));
  const kelas = (ini: boolean, lebarPenuh = false) => `flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${lebarPenuh ? "" : "sm:w-auto"} sm:whitespace-nowrap sm:px-2.5 xl:px-3 ${ini ? "bg-brand-soft text-brand-deep" : "text-ink-soft hover:bg-canvas hover:text-ink"}`;

  return (
    <nav
      ref={ref}
      aria-label={label}
      className={sekunder ? "col-span-full border-t border-line py-1.5" : "col-span-full py-1.5 xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:self-center"}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || (!grup && !ponsel)) return;
        e.stopPropagation();
        if (grup) {
          setGrupTerbuka(null);
          pemicu.current?.focus();
        } else {
          tutup();
          pemicuPonsel.current?.focus();
        }
      }}
    >
      <button
        ref={pemicuPonsel}
        type="button"
        aria-expanded={ponsel}
        aria-controls={id}
        onClick={() => { setGrupTerbuka(null); setPonselTerbuka(ponsel ? null : lokasi); }}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-left text-sm sm:hidden"
      >
        <Ikon nama={sekunder ? "pengaturan" : "dashboard"} className="h-4 w-4 shrink-0 text-brand" />
        <span className="shrink-0 font-semibold">{label}</span>
        <span className="min-w-0 flex-1 truncate text-right text-ink-soft">{anakAktif?.label ?? indukAktif?.label}</span>
        <Ikon nama="chevron" className={`h-4 w-4 shrink-0 text-ink-soft ${ponsel ? "-rotate-90" : "rotate-90"}`} />
      </button>

      <ul id={id} className={`${ponsel ? "mt-2 grid" : "hidden"} gap-1 rounded-xl border border-line bg-surface p-1.5 sm:mt-0 sm:flex sm:flex-wrap sm:border-0 sm:bg-transparent sm:p-0`}>
        {item.map((menu, posisi) => {
          const ini = menu.id === indukAktif?.id;
          const terbuka = grup === menu.id;
          const idGrup = `${id}-${menu.id.replaceAll(" ", "-")}`;
          return (
            <li key={menu.id} className="sm:relative">
              {menu.anak ? (
                <>
                  <button type="button" className={kelas(ini)} aria-expanded={terbuka} aria-controls={terbuka ? idGrup : undefined}
                    onClick={(e) => { pemicu.current = e.currentTarget; setGrupTerbuka(terbuka ? null : { id: menu.id, lokasi }); }}>
                    <Ikon nama={menu.ikon} className="h-4 w-4 shrink-0" />
                    <span className="flex-1 text-left">{menu.label}</span>
                    <Ikon nama="chevron" className={`h-3.5 w-3.5 shrink-0 ${terbuka ? "-rotate-90" : "rotate-90"}`} />
                  </button>
                  {terbuka && (
                    <ul id={idGrup} aria-label={menu.label} className={`my-1 ml-4 space-y-0.5 border-l border-line pl-2 sm:absolute sm:top-full sm:z-30 sm:ml-0 sm:max-h-[60vh] sm:w-max sm:min-w-56 sm:overflow-y-auto sm:rounded-xl sm:border sm:bg-surface sm:p-1.5 sm:shadow-card ${posisi >= 3 ? "sm:right-0" : "sm:left-0"}`}>
                      {menu.anak.map((anak) => (
                        <li key={anak.id}>
                          <Link href={href(anak.href)} onNavigate={tutup} aria-current={aktif(anak.href) ? "page" : undefined} className={kelas(aktif(anak.href), true)}>
                            <Ikon nama={anak.ikon} className="h-4 w-4 shrink-0" />
                            {anak.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : menu.href && (
                <Link href={href(menu.href)} onNavigate={tutup} aria-current={ini ? "page" : undefined} className={kelas(ini)}>
                  <Ikon nama={menu.ikon} className="h-4 w-4 shrink-0" />
                  {menu.label}
                  {menu.id === "jurnal-umum" && jumlahPerluReview > 0 && (
                    <span className="rounded-full bg-bad-soft px-1.5 text-xs font-bold leading-5 text-red-800" title="Transaksi perlu ditinjau">{jumlahPerluReview}<span className="sr-only"> transaksi perlu ditinjau</span></span>
                  )}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

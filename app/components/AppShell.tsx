"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import ThemeToggle from "./ThemeToggle";
import { Close, FileUp, Grid, Menu, Swap, Tag, TrendDown, TrendUp } from "./icons";
import { buildSidebar, pilarOf } from "./sidebarModel";

const TITLES: Record<string, [string, string]> = {
  "/": ["Dashboard", "Ringkasan keuangan dan aktivitas terkini"],
};

const STATIC_TITLES: Record<string, string> = {
  "/pencatatan": "Pencatatan",
  "/pemasukan": "Pemasukan",
  "/pengeluaran": "Pengeluaran",
  "/pindah-akun": "Pindah Akun",
  "/rules-kategori": "Aturan Kategorisasi",
  "/aset": "Aset",
  "/aset-bersih": "Aset Bersih",
  "/aset/inventaris": "Aset · Inventaris dan Penyusutan",
  "/liabilitas/ringkasan": "Liabilitas · Ringkasan Neraca",
  "/ekuitas": "Ekuitas",
};

const PILAR_LABEL: Record<string, string> = {
  aset: "Aset",
  liabilitas: "Liabilitas",
  ekuitas: "Ekuitas",
};

const titleCase = (slug: string) =>
  slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

/** Judul bar atas untuk rute dinamis: /liabilitas, /aset/<slug>, /neraca/<pilar>. */
export function routeTitle(pathname: string): string {
  const cleanPath = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  if (cleanPath === "/aset") return "Aset";
  if (cleanPath === "/aset/inventaris") return "Aset · Inventaris dan Penyusutan";
  if (cleanPath === "/liabilitas/ringkasan") return "Liabilitas · Ringkasan Neraca";
  if (cleanPath === "/ekuitas") return "Ekuitas";
  const [first, second] = cleanPath.split("/").filter(Boolean);
  if (first === "neraca" && second && PILAR_LABEL[second]) return `Neraca ${PILAR_LABEL[second]}`;
  if (first && PILAR_LABEL[first]) return second ? `${PILAR_LABEL[first]} · ${titleCase(second)}` : PILAR_LABEL[first];
  return "SIGMA";
}

const SIDEBAR_STRUCTURE = buildSidebar();
const INPUT_GROUP = SIDEBAR_STRUCTURE.groups.find((g) => g.id === "input-data");
const TRANSAKSI_GROUP = SIDEBAR_STRUCTURE.groups.find((g) => g.id === "transaksi");

export default function AppShell({ nav, children }: { nav: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [title, subtitle] = TITLES[pathname] ?? [
    STATIC_TITLES[pathname] ?? routeTitle(pathname),
    "",
  ];

  // Esc menutup drawer di layar kecil.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-screen lg:pl-[255px]" data-pilar={pilarOf(pathname)}>
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-ctl)] focus:bg-pill focus:px-4 focus:py-2 focus:font-semibold focus:text-pill-fg"
      >
        Lewati ke konten utama
      </a>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[1px] lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        id="sidebar"
        aria-label="Navigasi utama"
        className={`fixed inset-y-0 left-0 z-40 flex w-[255px] flex-col border-r border-line bg-surface transition-[transform,visibility] duration-200 lg:visible lg:translate-x-0 ${
          open ? "translate-x-0" : "max-lg:invisible -translate-x-full"
        }`}
      >
        {/* Kepala sidebar dipadatkan menjadi tinggi 60px */}
        <div className="flex h-[60px] items-center justify-between px-5">
          <div className="flex items-baseline gap-2">
            <p className="text-xl font-extrabold tracking-wide">SIGMA</p>
            <p className="text-xs font-semibold tracking-[0.25em] text-muted">ICHIBOT</p>
          </div>
          <button
            type="button"
            className="grid size-9 place-items-center rounded-[var(--radius-ctl)] text-muted hover:bg-surface-2 hover:text-fg lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Tutup menu"
          >
            <Close className="size-5" />
          </button>
        </div>

        <nav
          className="flex-1 overflow-y-auto px-3 pb-4"
          aria-label="Menu"
          // Tautan mana pun di dalam menu menutup drawer di layar kecil.
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          {/* 1. Dashboard di atas tanpa judul kelompok */}
          <ul className="space-y-1">
            <li>
              <Link
                href="/"
                data-pilar="umum"
                aria-current={pathname === "/" ? "page" : undefined}
                className={`flex items-center gap-3 rounded-[var(--radius-ctl)] px-4 py-2 text-sm font-medium transition-colors ${
                  pathname === "/"
                    ? "bg-pill text-pill-fg"
                    : "text-muted hover:bg-surface-2 hover:text-fg"
                }`}
              >
                <Grid className="size-5 shrink-0" />
                <span className="min-w-0 leading-snug">Dashboard</span>
              </Link>
            </li>
          </ul>

          {/* 2. Kelompok Input Data */}
          {INPUT_GROUP && INPUT_GROUP.items && (
            <div className="mt-4 pt-1">
              <p className="mb-1.5 px-4 text-xs font-semibold tracking-widest text-muted">
                {INPUT_GROUP.title}
              </p>
              <ul className="space-y-1">
                {INPUT_GROUP.items.map((item) => {
                  const active = pathname === item.href;
                  const Ico = item.icon === "Tag" ? Tag : FileUp;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        data-pilar={pilarOf(item.href)}
                        title={item.title}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-[var(--radius-ctl)] px-4 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-pill text-pill-fg"
                            : "text-muted hover:bg-surface-2 hover:text-fg"
                        }`}
                      >
                        <Ico className="size-5 shrink-0" />
                        <span className="min-w-0 leading-snug">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* 3. Kelompok Transaksi */}
          {TRANSAKSI_GROUP && TRANSAKSI_GROUP.items && (
            <div className="mt-4 pt-1">
              <p className="mb-1.5 px-4 text-xs font-semibold tracking-widest text-muted">
                {TRANSAKSI_GROUP.title}
              </p>
              <ul className="space-y-1">
                {TRANSAKSI_GROUP.items.map((item) => {
                  const active = pathname === item.href;
                  const Ico =
                    item.icon === "TrendUp"
                      ? TrendUp
                      : item.icon === "TrendDown"
                      ? TrendDown
                      : Swap;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        data-pilar={pilarOf(item.href)}
                        title={item.title}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-[var(--radius-ctl)] px-4 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "bg-pill text-pill-fg"
                            : "text-muted hover:bg-surface-2 hover:text-fg"
                        }`}
                      >
                        <Ico className="size-5 shrink-0" />
                        <span className="min-w-0 leading-snug">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* 4. Kelompok Posisi Keuangan (dari NavGroups via SidebarNav) */}
          {nav}
        </nav>

        {/* Kaki sidebar satu baris ringkas dengan teks lengkap sebagai atribut title */}
        <div
          title="SISTEM INFORMASI MANAJERIAL & ADMINISTRASI ICHIBOT · Powered by Ichibot 2026"
          className="border-t border-line px-5 py-3 text-xs text-muted"
        >
          <p className="truncate font-medium">SIGMA Ichibot 2026</p>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-bg/90 px-4 py-3.5 backdrop-blur sm:gap-3 sm:px-8">
        <button
          type="button"
          className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-ctl)] border border-line hover:bg-surface-2 lg:hidden"
          onClick={() => setOpen(true)}
          aria-label="Buka menu"
          aria-expanded={open}
          aria-controls="sidebar"
        >
          <Menu />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg leading-tight font-bold sm:text-2xl">{title}</h1>
          {subtitle && <p className="truncate text-xs text-muted sm:text-sm">{subtitle}</p>}
        </div>
        <ThemeToggle />
      </header>

      <main id="konten" tabIndex={-1} className="mx-auto w-full max-w-[1600px] px-4 py-6 outline-none sm:px-8 sm:py-8">
        {children}
      </main>
    </div>
  );
}

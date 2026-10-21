"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import ThemeToggle from "./ThemeToggle";
import { Bell, Box, Close, FileUp, Grid, Menu, Swap, Tag, TrendDown, TrendUp, User } from "./icons";

const MENU = [
  { label: "Dashboard", href: "/", icon: Grid },
  { label: "Pencatatan", href: "/pencatatan", icon: FileUp },
  { label: "Pemasukan", href: "/pemasukan", icon: TrendUp },
  { label: "Pengeluaran", href: "/pengeluaran", icon: TrendDown },
  { label: "Total Aset bersih dan Penyusutan", href: "/aset-bersih", icon: Box },
  { label: "Pindah Akun", href: "/pindah-akun", icon: Swap },
  { label: "Rules Kategori", href: "/rules-kategori", icon: Tag },
];

const TITLES: Record<string, [string, string]> = {
  "/": ["Dashboard", "Ringkasan keuangan dan aktivitas terkini"],
};

const PILAR_LABEL: Record<string, string> = { aset: "Aset", liabilitas: "Liabilitas", ekuitas: "Ekuitas" };
const titleCase = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

/** Judul bar atas untuk rute di luar MENU: /liabilitas, /aset/<slug>, /neraca/<pilar>. */
function routeTitle(pathname: string): string {
  const [first, second] = pathname.split("/").filter(Boolean);
  if (first === "neraca" && second && PILAR_LABEL[second]) return `Neraca ${PILAR_LABEL[second]}`;
  if (first && PILAR_LABEL[first]) return second ? `${PILAR_LABEL[first]} · ${titleCase(second)}` : PILAR_LABEL[first];
  return "SIGMA";
}

export default function AppShell({ nav, children }: { nav: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [title, subtitle] = TITLES[pathname] ?? [
    MENU.find((m) => m.href === pathname)?.label ?? routeTitle(pathname),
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
    <div className="min-h-screen lg:pl-[255px]">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-pill focus:px-4 focus:py-2 focus:font-semibold focus:text-pill-fg"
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
        <div className="flex items-start justify-between px-6 pt-6 pb-4">
          <div>
            <p className="text-3xl leading-none font-extrabold tracking-wide">SIGMA</p>
            <p className="mt-1 text-sm font-medium tracking-[0.3em] text-muted">ICHIBOT</p>
          </div>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg lg:hidden"
            onClick={() => setOpen(false)}
            aria-label="Tutup menu"
          >
            <Close />
          </button>
        </div>
        <nav
          className="flex-1 overflow-y-auto px-3 pb-4"
          aria-label="Menu"
          // Tautan mana pun di dalam menu (termasuk grup Neraca) menutup drawer di layar kecil.
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          <ul className="space-y-1">
            {MENU.map((m) => {
              const active = pathname === m.href;
              const Ico = m.icon;
              return (
                <li key={m.href}>
                  <Link
                    href={m.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-[var(--radius-ctl)] px-4 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-pill text-pill-fg"
                        : "text-muted hover:bg-surface-2 hover:text-fg"
                    }`}
                  >
                    <Ico className="size-5 shrink-0" />
                    <span className="min-w-0 leading-snug">{m.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 mb-2 px-4 text-xs font-semibold tracking-widest text-muted">
            NERACA &amp; KATEGORI TUJUAN
          </p>
          {nav}
        </nav>
        <div className="border-t border-line px-6 py-4 text-xs leading-4 text-muted">
          <p className="font-semibold tracking-wider">
            SISTEM INFORMASI MANAJERIAL &amp; ADMINISTRASI ICHIBOT
          </p>
          <p>Powered by Ichibot 2026</p>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-bg/90 px-4 py-3.5 backdrop-blur sm:gap-3 sm:px-8">
        <button
          type="button"
          className="grid size-10 shrink-0 place-items-center rounded-lg border border-line hover:bg-surface-2 lg:hidden"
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
        <button
          type="button"
          aria-label="Notifikasi"
          className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface transition-colors hover:bg-surface-2"
        >
          <Bell />
        </button>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold">Admin Ichibot</p>
            <p className="text-xs tracking-wider text-muted">INTERNAL</p>
          </div>
          <div
            className="grid size-10 shrink-0 place-items-center rounded-full bg-violet/20 text-violet"
            aria-hidden="true"
          >
            <User />
          </div>
        </div>
      </header>
      <main id="konten" tabIndex={-1} className="mx-auto w-full max-w-[1600px] px-4 py-6 outline-none sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}

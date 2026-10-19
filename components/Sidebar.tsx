"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileUp,
  TrendingUp,
  TrendingDown,
  Boxes,
  Landmark,
  ArrowLeftRight,
  Tag,
  ChevronDown,
  Wallet,
  Scale,
} from "lucide-react";

interface KategoriSidebarItem {
  id: string;
  nama: string;
  kategoriNeraca: "ASET" | "LIABILITAS" | "EKUITAS";
  aktif: boolean;
}

const navItems: {
  name: string;
  href: string;
  icon: React.ElementType;
}[] = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Pencatatan", href: "/pencatatan", icon: FileUp },
  { name: "Pemasukan", href: "/detail/pemasukan", icon: TrendingUp },
  { name: "Pengeluaran", href: "/detail/pengeluaran", icon: TrendingDown },
  {
    name: "Total Aset bersih dan Penyusutan",
    href: "/detail/aset",
    icon: Boxes,
  },
  { name: "Pindah Akun", href: "/detail/pindah-akun", icon: ArrowLeftRight },
  { name: "Rules Kategori", href: "/rules", icon: Tag },
];

const neracaSidebars: {
  name: string;
  pilar: "ASET" | "LIABILITAS" | "EKUITAS";
  href: string;
  icon: React.ElementType;
  accent: string;
}[] = [
  {
    name: "Aset",
    pilar: "ASET",
    href: "/neraca/aset",
    icon: Wallet,
    accent: "text-blue-400",
  },
  {
    name: "Liabilitas",
    pilar: "LIABILITAS",
    href: "/neraca/liabilitas",
    icon: Landmark,
    accent: "text-orange-400",
  },
  {
    name: "Ekuitas",
    pilar: "EKUITAS",
    href: "/neraca/ekuitas",
    icon: Scale,
    accent: "text-purple-400",
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [kategoriList, setKategoriList] = useState<KategoriSidebarItem[]>([]);
  const [openPilars, setOpenPilars] = useState<Record<string, boolean>>({
    ASET: true,
    LIABILITAS: true,
    EKUITAS: true,
  });

  const loadKategori = useCallback(async () => {
    try {
      const res = await fetch("/api/kategori-tujuan?aktif=true");
      if (res.ok) {
        setKategoriList(await res.json());
      }
    } catch {
      // ignore fetch error on sidebar mount
    }
  }, []);

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadKategori();
    const handler = () => loadKategori();
    window.addEventListener("kategori-tujuan-updated", handler);
    return () => window.removeEventListener("kategori-tujuan-updated", handler);
  }, [loadKategori]);

  const togglePilar = (pilar: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOpenPilars((prev) => ({ ...prev, [pilar]: !prev[pilar] }));
  };

  return (
    <aside className="w-64 bg-[#111823] flex flex-col border-r border-[#1e293b] shrink-0 overflow-y-auto">
      <div className="p-6">
        <div className="flex flex-col text-2xl font-bold tracking-widest text-white leading-tight">
          SIGMA
          <span className="text-sm font-medium tracking-wide text-gray-400 -mt-1">
            ICHIBOT
          </span>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1 mt-1">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg transition-colors ${
                active
                  ? "bg-white text-black"
                  : "text-gray-400 hover:text-white hover:bg-[#1a222f]"
              }`}
            >
              <div className="flex items-center gap-3">
                <item.icon className="w-5 h-5 shrink-0" />
                <span className="font-medium text-xs leading-snug">
                  {item.name}
                </span>
              </div>
            </Link>
          );
        })}

        {/* ── 3 Sidebar Baru: Aset, Liabilitas, Ekuitas ───────── */}
        <div className="pt-4 pb-1 px-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
            Neraca & Kategori Tujuan
          </p>
        </div>

        {neracaSidebars.map((sb) => {
          const active =
            pathname === sb.href ||
            (sb.pilar === "LIABILITAS" && pathname === "/detail/liabilitas");
          const isOpen = Boolean(openPilars[sb.pilar]);
          const children = kategoriList.filter(
            (k) => k.kategoriNeraca === sb.pilar && k.aktif
          );

          return (
            <div key={sb.pilar} className="space-y-0.5">
              <Link
                href={sb.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg transition-colors ${
                  active
                    ? "bg-white text-black"
                    : "text-gray-300 hover:text-white hover:bg-[#1a222f]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <sb.icon
                    className={`w-5 h-5 shrink-0 ${active ? "text-black" : sb.accent}`}
                  />
                  <span className="font-semibold text-sm">{sb.name}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => togglePilar(sb.pilar, e)}
                  className="p-0.5 rounded hover:bg-black/10"
                  title="Tampilkan/Sembunyikan Kategori Tujuan"
                >
                  <ChevronDown
                    className={`w-4 h-4 opacity-70 transition-transform ${
                      isOpen ? "rotate-0" : "-rotate-90"
                    }`}
                  />
                </button>
              </Link>

              {isOpen && children.length > 0 && (
                <div className="pl-8 pr-2 py-1 space-y-0.5">
                  {children.map((kat) => {
                    const isLaba = kat.nama
                      .toLowerCase()
                      .includes("laba (rugi) berjalan");
                    return (
                      <Link
                        key={kat.id}
                        href={`${sb.href}?kategori=${encodeURIComponent(kat.nama)}`}
                        className="block px-2.5 py-1.5 rounded-md text-[11px] text-gray-400 hover:text-white hover:bg-[#1a222f] transition-colors truncate"
                      >
                        - {kat.nama}
                        {isLaba ? " diadjust" : ""}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#1e293b] text-[10px] text-gray-500 leading-tight mt-4">
        SISTEM INFORMASI MANAJERIAL &<br />
        ADMINISTRASI ICHIBOT
        <div className="mt-1">Powered by Ichibot 2026</div>
      </div>
    </aside>
  );
}

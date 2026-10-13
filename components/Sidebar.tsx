"use client";

import React from "react";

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
} from "lucide-react";

const navItems: { name: string; href: string; icon: React.ElementType; hasChildren?: boolean }[] = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Pencatatan", href: "/pencatatan", icon: FileUp },
  { name: "Pemasukan", href: "/detail/pemasukan", icon: TrendingUp },
  { name: "Pengeluaran", href: "/detail/pengeluaran", icon: TrendingDown },
  { name: "Aset", href: "/detail/aset", icon: Boxes },
  { name: "Liabilitas", href: "/detail/liabilitas", icon: Landmark },
  { name: "Pindah Akun", href: "/detail/pindah-akun", icon: ArrowLeftRight },
  { name: "Rules Kategori", href: "/rules", icon: Tag },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-[#111823] flex flex-col border-r border-[#1e293b] shrink-0">
      <div className="p-6">
        <div className="flex flex-col text-2xl font-bold tracking-widest text-white leading-tight">
          SIGMA
          <span className="text-sm font-medium tracking-wide text-gray-400 -mt-1">
            ICHIBOT
          </span>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1 mt-2">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center justify-between px-4 py-2.5 rounded-lg transition-colors ${
                active
                  ? "bg-white text-black"
                  : "text-gray-400 hover:text-white hover:bg-[#1a222f]"
              }`}
            >
              <div className="flex items-center gap-3">
                <item.icon className="w-5 h-5" />
                <span className="font-medium text-sm">{item.name}</span>
              </div>
              {item.hasChildren && (
                <ChevronDown className="w-4 h-4 opacity-50 -rotate-90" />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#1e293b] text-[10px] text-gray-500 leading-tight">
        SISTEM INFORMASI MANAJERIAL &<br />
        ADMINISTRASI ICHIBOT
        <div className="mt-1">Powered by Ichibot 2026</div>
      </div>
    </aside>
  );
}

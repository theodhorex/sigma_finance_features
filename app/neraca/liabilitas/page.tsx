"use client";

import React, { Suspense } from "react";
import AppShell from "@/components/AppShell";
import NeracaPilarView from "@/components/NeracaPilarView";
import Link from "next/link";
import { Loader2, CreditCard } from "lucide-react";

export default function NeracaLiabilitasPage() {
  return (
    <AppShell
      title="Liabilitas — Kategori Tujuan & Rincian Transaksi"
      description="Daftar Kategori Tujuan Liabilitas (Hutang Bank, Hutang Perorangan, Hutang Usaha, dll) beserta rincian transaksi dan pengelolaan kategori"
    >
      <div className="mb-5 flex items-center justify-between bg-[#111823] border border-[#1e293b] rounded-xl px-4 py-3">
        <p className="text-xs text-gray-400">
          Ingin mencatat pembayaran cicilan atau melihat jatuh tempo hutang?
        </p>
        <Link
          href="/detail/liabilitas"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-orange-500/15 hover:bg-orange-500/25 text-orange-400 border border-orange-500/30 transition-colors"
        >
          <CreditCard className="w-3.5 h-3.5" />
          Buka Jadwal & Pembayaran Liabilitas
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20 text-gray-500 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat Kategori Tujuan Liabilitas...</span>
          </div>
        }
      >
        <NeracaPilarView pilar="LIABILITAS" />
      </Suspense>
    </AppShell>
  );
}

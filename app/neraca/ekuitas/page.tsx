"use client";

import React, { Suspense } from "react";
import AppShell from "@/components/AppShell";
import NeracaPilarView from "@/components/NeracaPilarView";
import { Loader2 } from "lucide-react";

export default function NeracaEkuitasPage() {
  return (
    <AppShell
      title="Ekuitas — Kategori Tujuan & Rincian Transaksi"
      description="Daftar Kategori Tujuan Ekuitas (Modal Pemilik, Laba (Rugi) Berjalan diadjust, dll) beserta rincian transaksi dan pengelolaan kategori"
    >
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-20 text-gray-500 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat Kategori Tujuan Ekuitas...</span>
          </div>
        }
      >
        <NeracaPilarView pilar="EKUITAS" />
      </Suspense>
    </AppShell>
  );
}

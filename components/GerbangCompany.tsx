"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useLini } from "@/components/LiniContext";

// Menu yang sudah memahami lini. Menu lain (Kas dan Bank, Arsip, dan sejenisnya) hanya untuk lini utama: untuk lini lain
// tidak menampilkan data lini utama (supaya tidak salah dibaca), melainkan penjelasan.
const MENU_SIAP = new Set(["beranda", "pengaturan", "aset", "persediaan", "faktur", "hutang", "jurnal-umum", "piutang", "ringkasan-aset", "ringkasan-liabilitas", "ringkasan-ekuitas", "ekuitas", "arsip"]);

export default function GerbangCompany({ menu, children }: { menu: string; children: ReactNode }) {
  const { daftar, utamaId } = useLini();
  const company = useSearchParams().get("company") ?? utamaId;
  if (company === utamaId || MENU_SIAP.has(menu)) return <>{children}</>;
  return (
    <div className="rounded-xl border border-dashed border-line bg-canvas px-4 py-12 text-center text-sm text-ink-soft">
      Menu ini hanya untuk lini utama. Pilih <b>{daftar.find((c) => c.id === utamaId)?.nama ?? "lini utama"}</b> di dropdown Lini Usaha untuk memakainya, atau buka menu Laporan Keuangan.
    </div>
  );
}

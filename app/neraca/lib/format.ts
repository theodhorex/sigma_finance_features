import { formatRupiah } from "@/lib/format";
import type { PosisiMutasi, NeracaKategori } from "@prisma/client";
import type { PilarParam } from "@/lib/types/neraca";

export function formatNeracaSaldo(saldo: number): string {
  return formatRupiah(saldo);
}

export interface SaldoExplanation {
  isContra: boolean;
  label: string;
  badgeCls: string;
  nominalCls: string;
}

export function formatSaldoExplanation(saldo: number, saldoNormal: PosisiMutasi): SaldoExplanation {
  const isContra = saldo < 0;
  if (saldoNormal === "DEBIT") {
    return {
      isContra,
      label: isContra ? "Kontra (mengurangi aset/ekuitas)" : "Normal (Debit)",
      badgeCls: isContra ? "bg-amber-500/15 text-amber-400" : "bg-blue-500/15 text-blue-400",
      nominalCls: isContra ? "text-amber-400" : "text-fg",
    };
  } else {
    return {
      isContra,
      label: isContra ? "Kontra (mengurangi kewajiban/ekuitas)" : "Normal (Kredit)",
      badgeCls: isContra ? "bg-amber-500/15 text-amber-400" : "bg-purple-500/15 text-purple-400",
      nominalCls: isContra ? "text-amber-400" : "text-fg",
    };
  }
}

export interface PilarTheme {
  pilar: PilarParam;
  pilarEnum: NeracaKategori;
  label: string;
  accentColor: string;
  badgeColor: string;
  description: string;
}

export function getPilarTheme(pilar: PilarParam): PilarTheme {
  switch (pilar) {
    case "aset":
      return {
        pilar: "aset",
        pilarEnum: "ASET" as NeracaKategori,
        label: "Aset",
        accentColor: "text-blue-400",
        badgeColor: "bg-blue-500/10 text-blue-400 border-blue-500/20",
        description: "Daftar kategori tujuan aset (kas, piutang, aset tetap) beserta saldo dan mutasi.",
      };
    case "liabilitas":
      return {
        pilar: "liabilitas",
        pilarEnum: "LIABILITAS" as NeracaKategori,
        label: "Liabilitas",
        accentColor: "text-amber-400",
        badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
        description: "Daftar kategori tujuan liabilitas (kewajiban lancar, jangka panjang) beserta saldo.",
      };
    case "ekuitas":
      return {
        pilar: "ekuitas",
        pilarEnum: "EKUITAS" as NeracaKategori,
        label: "Ekuitas",
        accentColor: "text-purple-400",
        badgeColor: "bg-purple-500/10 text-purple-400 border-purple-500/20",
        description: "Daftar kategori tujuan ekuitas (modal, laba ditahan, laba periode berjalan) beserta saldo.",
      };
  }
}

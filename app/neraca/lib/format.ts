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
      badgeCls: isContra ? "bg-warn/15 text-warn" : "bg-info/15 text-info",
      nominalCls: isContra ? "text-warn" : "text-fg",
    };
  } else {
    return {
      isContra,
      label: isContra ? "Kontra (mengurangi kewajiban/ekuitas)" : "Normal (Kredit)",
      badgeCls: isContra ? "bg-warn/15 text-warn" : "bg-violet/15 text-violet",
      nominalCls: isContra ? "text-warn" : "text-fg",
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
        accentColor: "text-info",
        badgeColor: "bg-info/10 text-info border-info/20",
        description: "Daftar kategori tujuan aset (kas, piutang, aset tetap) beserta saldo dan mutasi.",
      };
    case "liabilitas":
      return {
        pilar: "liabilitas",
        pilarEnum: "LIABILITAS" as NeracaKategori,
        label: "Liabilitas",
        accentColor: "text-warn",
        badgeColor: "bg-warn/10 text-warn border-warn/20",
        description: "Daftar kategori tujuan liabilitas (kewajiban lancar, jangka panjang) beserta saldo.",
      };
    case "ekuitas":
      return {
        pilar: "ekuitas",
        pilarEnum: "EKUITAS" as NeracaKategori,
        label: "Ekuitas",
        accentColor: "text-violet",
        badgeColor: "bg-violet/10 text-violet border-violet/20",
        description: "Daftar kategori tujuan ekuitas (modal, laba ditahan, laba periode berjalan) beserta saldo.",
      };
  }
}

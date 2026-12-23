import type { SumberJurnal } from "@prisma/client";

export type BarisSpec = { akunKode: string; debit: number; kredit: number; proyekId?: string | null; alokasi?: number };
export type JurnalSpec = {
  tanggal: Date; uraian: string; sumber: SumberJurnal; sumberId: string | null;
  urutDalamSumber: number; baris: BarisSpec[]; alokasi?: string | null;
};

export function cekSeimbang(spec: JurnalSpec): void {
  const d = spec.baris.reduce((s, b) => s + b.debit, 0);
  const k = spec.baris.reduce((s, b) => s + b.kredit, 0);
  if (Math.abs(d - k) > 0.005) throw new Error(`Jurnal tidak seimbang (${spec.uraian}): debit ${d} <> kredit ${k}`);
}

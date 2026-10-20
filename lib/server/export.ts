import "server-only";
import { MONTH_NAMES } from "@/lib/format";
import type { Entity } from "@/lib/types/dashboard";
import { toCsv, type Sel } from "./csv";
import { hitungLabaRugi, hitungNeraca } from "./laporan";

export type JenisLaporan = "laba-rugi" | "neraca";

export async function eksporCsv(jenis: JenisLaporan, year: number, month: number, entity: Entity): Promise<{ filename: string; body: string }> {
  const periode = `${MONTH_NAMES[month - 1]} ${year}`;
  if (jenis === "laba-rugi") {
    const lr = await hitungLabaRugi(year, month, entity);
    const rows: Sel[][] = [
      ["Laporan Laba Rugi", periode, `Entitas: ${entity}`],
      [],
      ["Bagian", "Akun", "Jumlah Transaksi", "Jumlah (IDR)"],
      ...lr.revenue.map((l): Sel[] => ["Pendapatan", l.label, l.count, l.amount]),
      ["Pendapatan", "TOTAL PENDAPATAN", lr.incomeCount, lr.totalRevenue],
      ...lr.expense.map((l): Sel[] => ["Beban", l.label, l.count, l.amount]),
      ["Beban", "TOTAL BEBAN", lr.expenseCount, lr.totalExpense],
      ["Laba", "LABA (RUGI) BERSIH", null, lr.net],
    ];
    return { filename: `laba-rugi-${year}-${String(month).padStart(2, "0")}-${entity}.csv`, body: toCsv(rows) };
  }
  const nr = await hitungNeraca(year, month);
  const rows: Sel[][] = [
    ["Neraca", `Per akhir ${periode}`, "Konsolidasi (tanpa filter entitas)"],
    [],
    ["Bagian", "Akun", "Jumlah (IDR)"],
    ...nr.assets.map((l): Sel[] => ["Aset", l.label, l.amount]),
    ["Aset", "TOTAL ASET", nr.totalAssets],
    ...nr.liabilities.map((l): Sel[] => ["Liabilitas", l.label, l.amount]),
    ["Liabilitas", "TOTAL LIABILITAS", nr.totalLiabilities],
    ...nr.equity.map((l): Sel[] => ["Ekuitas", l.label, l.amount]),
    ["Ekuitas", "TOTAL EKUITAS", nr.totalEquity],
    ["Pasiva", "LIABILITAS + EKUITAS", nr.liabilitiesPlusEquity],
  ];
  return { filename: `neraca-${year}-${String(month).padStart(2, "0")}.csv`, body: toCsv(rows) };
}

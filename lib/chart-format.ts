import { MONTH_NAMES, formatRupiah } from "@/lib/format";

/** Jam lokal "HH:MM:SS" untuk indikator "Diperbarui". */
export function formatClock(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** Ringkasan teks grafik untuk pembaca layar (aria-label). */
export function chartSummary(a: {
  mode: "monthly" | "yearly"; kind: "bar" | "line"; month: number; year: number;
  totals: { income: number; expense: number; net: number };
}): string {
  const periode = a.mode === "monthly" ? `${MONTH_NAMES[a.month - 1]} ${a.year}` : `tahun ${a.year}`;
  return `Grafik ${a.kind === "bar" ? "batang" : "garis"} pemasukan dan pengeluaran ${periode}. `
    + `Total pemasukan ${formatRupiah(a.totals.income)}, total pengeluaran ${formatRupiah(a.totals.expense)}, net ${formatRupiah(a.totals.net)}.`;
}

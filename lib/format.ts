const duaDesimal = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1234567.5 -> "1.234.567,50"; nol -> "-" */
export function rupiah(n: number): string {
  return Math.abs(n) < 0.005 ? "-" : duaDesimal.format(n);
}

/** Membaca angka yang diketik: "1.234.567,50", "1234567.5", "Rp 1.000" -> number. Tidak valid -> NaN. */
export function parseAngka(nilai: unknown): number {
  if (typeof nilai === "number") return nilai;
  let s = String(nilai ?? "").replace(/rp|\s/gi, "");
  if (s === "") return NaN;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

const bentukInput = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
/** Angka untuk kolom isian: 179083174.95 -> "179.083.174,95" (tanpa "-" untuk nol). */
export function angkaInput(n: number): string {
  return bentukInput.format(n);
}

const tanpaDesimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
/** 1234567.8 -> "Rp 1.234.568" */
export function rpBulat(n: number): string {
  return `Rp ${tanpaDesimal.format(Math.round(n))}`;
}

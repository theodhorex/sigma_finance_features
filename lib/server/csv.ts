// Penulis CSV murni. Sel berawalan = + - @ (tab/CR) diberi awalan ' untuk mencegah formula injection di Excel.
export type Sel = string | number | null | undefined;

export function escapeSel(v: Sel): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "number" ? String(v) : v;
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Sel[][]): string {
  return "﻿" + rows.map((r) => r.map(escapeSel).join(",")).join("\r\n") + "\r\n";
}

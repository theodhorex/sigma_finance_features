"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { ChartResponse, Entity } from "@/lib/types/dashboard";
import { MONTH_NAMES, formatRupiah } from "@/lib/format";
import { chartSummary, formatClock } from "@/lib/chart-format";
import { useChartData, type Mode } from "./useChartData";

type Kind = "bar" | "line";

const field = "field w-auto min-w-24";

const FinancialChart = dynamic(() => import("./FinancialChart"), {
  ssr: false, // Recharts hanya dimuat di klien, dan hanya saat kartu dirender
  loading: () => <div className="skeleton h-[300px]" aria-hidden="true" />,
});

function DataTable({ data }: { data: ChartResponse }) {
  return (
    // Pembungkus yang di-sr-only: tabel dengan sr-only sendiri tetap melebar (tinggi 1px diabaikan) dan memanjangkan halaman.
    <div className="sr-only">
    <table>
      <caption>Data grafik keuangan</caption>
      <thead><tr><th scope="col">Periode</th><th scope="col">Pemasukan</th><th scope="col">Pengeluaran</th></tr></thead>
      <tbody>
        {data.points.map((p, i) => (
          <tr key={p.label + i}><th scope="row">{p.label}</th><td>{formatRupiah(p.income)}</td><td>{formatRupiah(p.expense)}</td></tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

export default function ChartCard({ initial, month, year, entity }: { initial: ChartResponse; month: number; year: number; entity: Entity }) {
  const [mode, setMode] = useState<Mode>("monthly");
  const [kind, setKind] = useState<Kind>("bar");
  const [m, setM] = useState(month);
  const [yr, setYr] = useState(year);
  const years = Array.from({ length: 5 }, (_, i) => year - 3 + i);
  const { data, updatedAt, error, loading } = useChartData(initial, entity, mode, m, yr);

  const stats = [
    { label: "Total Pemasukan", v: data.totals.income, c: "text-ok" },
    { label: "Total Pengeluaran", v: data.totals.expense, c: "text-bad" },
    { label: "Net", v: data.totals.net, c: "text-info" },
  ];

  return (
    <section aria-labelledby="grafik" className="card">
      <div className="card-head">
        <h2 id="grafik" className="card-title mr-auto">Grafik Keuangan</h2>
        <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-3">
        <div role="group" aria-label="Rentang" className="seg">
          <button type="button" aria-pressed={mode === "monthly"} className="seg-item" onClick={() => setMode("monthly")}>Bulanan</button>
          <button type="button" aria-pressed={mode === "yearly"} className="seg-item" onClick={() => setMode("yearly")}>Tahunan</button>
        </div>
        <div role="group" aria-label="Jenis grafik" className="seg">
          <button type="button" aria-pressed={kind === "bar"} className="seg-item" onClick={() => setKind("bar")}>Bar</button>
          <button type="button" aria-pressed={kind === "line"} className="seg-item" onClick={() => setKind("line")}>Line</button>
        </div>
        <label className="sr-only" htmlFor="chart-year">Tahun</label>
        <select id="chart-year" className={field} value={yr} onChange={(e) => setYr(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        {mode === "monthly" && (
          <>
            <label className="sr-only" htmlFor="chart-month">Bulan</label>
            <select id="chart-month" className={field} value={m} onChange={(e) => setM(Number(e.target.value))}>
              {MONTH_NAMES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
            </select>
          </>
        )}
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 p-5 pb-0 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-line bg-surface-2/50 px-4 py-3">
            <dt className="text-[13px] text-muted">{s.label}</dt>
            <dd className={`mt-0.5 text-xl leading-7 font-bold tabular-nums ${s.c}`}>{formatRupiah(s.v)}</dd>
          </div>
        ))}
      </dl>

      <div className={`px-3 pt-5 transition-opacity sm:px-5 ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
        <div role="img" aria-label={chartSummary({ mode, kind, month: m, year: yr, totals: data.totals })}>
          <FinancialChart data={data} kind={kind} />
        </div>
        <DataTable data={data} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-3 px-5 pt-1 pb-4 text-[13px] text-muted">
        {/* Hanya status gagal yang diumumkan (polite); waktu pembaruan sengaja tidak di dalam live region. */}
        <span role="status" className="text-bad">{error ? "Gagal memperbarui, mencoba lagi otomatis. Data lama tetap ditampilkan." : ""}</span>
        {updatedAt && <span>Diperbarui {formatClock(updatedAt)}</span>}
      </div>
    </section>
  );
}

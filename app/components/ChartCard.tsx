"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { ChartResponse, Entity } from "@/lib/types/dashboard";
import { formatRupiah } from "@/lib/format";
import { chartSummary, formatClock } from "@/lib/chart-format";
import { useChartData, type Mode } from "./useChartData";
import { SegmentedControl, type SegmentedControlItem } from "./ui/SegmentedControl";

type Kind = "bar" | "line";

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
        <thead>
          <tr>
            <th scope="col">Periode</th>
            <th scope="col">Pemasukan</th>
            <th scope="col">Pengeluaran</th>
          </tr>
        </thead>
        <tbody>
          {data.points.map((p, i) => (
            <tr key={p.label + i}>
              <th scope="row">{p.label}</th>
              <td>{formatRupiah(p.income)}</td>
              <td>{formatRupiah(p.expense)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const MODE_ITEMS: SegmentedControlItem<Mode>[] = [
  { value: "monthly", label: "Bulanan" },
  { value: "yearly", label: "Tahunan" },
];

const KIND_ITEMS: SegmentedControlItem<Kind>[] = [
  { value: "bar", label: "Batang" },
  { value: "line", label: "Garis" },
];

export default function ChartCard({
  initial,
  month,
  year,
  entity,
}: {
  initial: ChartResponse;
  month: number;
  year: number;
  entity: Entity;
}) {
  const [mode, setMode] = useState<Mode>("monthly");
  const [kind, setKind] = useState<Kind>("bar");
  const { data, updatedAt, error, loading } = useChartData(initial, entity, mode, month, year);

  return (
    <section aria-labelledby="grafik" className="card">
      <div className="card-head flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 id="grafik" className="card-title">Grafik Keuangan</h2>
          <dl className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <div className="flex items-center gap-1">
              <dt className="text-muted">Total Pemasukan:</dt>
              <dd className="font-semibold tabular-nums text-ok">{formatRupiah(data.totals.income)}</dd>
            </div>
            <div className="flex items-center gap-1">
              <dt className="text-muted">Total Pengeluaran:</dt>
              <dd className="font-semibold tabular-nums text-bad">{formatRupiah(data.totals.expense)}</dd>
            </div>
            <div className="flex items-center gap-1">
              <dt className="text-muted">Bersih:</dt>
              <dd className="font-semibold tabular-nums text-info">{formatRupiah(data.totals.net)}</dd>
            </div>
          </dl>
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-3">
          <SegmentedControl
            accessibleLabel="Rentang"
            items={MODE_ITEMS}
            selectedItem={mode}
            onSelectionChange={setMode}
          />
          <SegmentedControl
            accessibleLabel="Jenis grafik"
            items={KIND_ITEMS}
            selectedItem={kind}
            onSelectionChange={setKind}
          />
        </div>
      </div>

      <div className={`px-3 pt-5 transition-opacity sm:px-5 ${loading ? "opacity-50" : ""}`} aria-busy={loading}>
        <div role="img" aria-label={chartSummary({ mode, kind, month, year, totals: data.totals })}>
          <FinancialChart data={data} kind={kind} />
        </div>
        <DataTable data={data} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-3 px-5 pt-1 pb-4 text-[13px] text-muted">
        {/* Hanya status gagal yang diumumkan (polite); waktu pembaruan sengaja tidak di dalam live region. */}
        <span role="status" className="text-bad">
          {error ? "Gagal memperbarui, mencoba lagi otomatis. Data lama tetap ditampilkan." : ""}
        </span>
        {updatedAt && <span>Diperbarui {formatClock(updatedAt)}</span>}
      </div>
    </section>
  );
}

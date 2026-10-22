"use client";

// Grafik Recharts (dimuat lazy oleh ChartCard). Tampilan meniru project lama
// (components/FinancialChart.tsx): bar & line, sumbu Y "15.0jt", tooltip kustom, legend, tema gelap/terang
// lewat variabel CSS (--green/--red/--muted/--border). Pemasukan hijau (garis solid), Pengeluaran merah
// (garis putus-putus) agar tidak bergantung pada warna saja.
import { useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";
import type { ChartResponse } from "@/lib/types/dashboard";
import { formatCompactJt, formatRupiah } from "@/lib/format";

const TICK = { fill: "var(--muted)", fontSize: 12 };
const GREEN = "var(--green)";
const RED = "var(--red)";

function ChartTooltip({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-3 text-[13px] shadow-[var(--shadow-card)]">
      <p className="mb-2 font-semibold text-fg">{label}</p>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center justify-between gap-6 py-0.5">
          <span className="flex items-center gap-2 text-muted">
            <span className="size-2.5 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
            {p.name}
          </span>
          <span className="font-medium tabular-nums text-fg">{formatRupiah(Number(p.value))}</span>
        </div>
      ))}
    </div>
  );
}

/** Animasi dimatikan bila pengguna meminta gerak dikurangi. */
function useAnimasiGrafik(): boolean {
  const [animasi] = useState(() => typeof window === "undefined" || !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  return animasi;
}

const legendText = (v: string) => <span className="text-muted">{v}</span>;

export default function FinancialChart({ data, kind }: { data: ChartResponse; kind: "bar" | "line" }) {
  const animasi = useAnimasiGrafik();
  const common = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" strokeOpacity={0.7} vertical={false} />
      <XAxis dataKey="label" tick={TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={12} />
      <YAxis tickFormatter={formatCompactJt} tick={TICK} axisLine={false} tickLine={false} width={58} />
      <Legend wrapperStyle={{ fontSize: 13, paddingTop: 12 }} formatter={legendText} />
    </>
  );
  return (
    <ResponsiveContainer width="100%" height={300}>
      {kind === "bar" ? (
        <BarChart data={data.points} barCategoryGap="30%" barGap={4}>
          {common}
          <Tooltip content={ChartTooltip} cursor={{ fill: "var(--border)", opacity: 0.3 }} />
          <Bar dataKey="income" name="Pemasukan" fill={GREEN} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={animasi} animationDuration={900} animationEasing="ease-out" />
          <Bar dataKey="expense" name="Pengeluaran" fill={RED} radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={animasi} animationDuration={900} animationBegin={150} animationEasing="ease-out" />
        </BarChart>
      ) : (
        <LineChart data={data.points}>
          {common}
          <Tooltip content={ChartTooltip} />
          <Line dataKey="income" name="Pemasukan" stroke={GREEN} strokeWidth={2} dot={false} activeDot={{ r: 5 }} isAnimationActive={animasi} animationDuration={1000} animationEasing="ease-out" />
          <Line dataKey="expense" name="Pengeluaran" stroke={RED} strokeWidth={2} strokeDasharray="6 3" dot={false} activeDot={{ r: 5 }} isAnimationActive={animasi} animationDuration={1000} animationEasing="ease-out" />
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}

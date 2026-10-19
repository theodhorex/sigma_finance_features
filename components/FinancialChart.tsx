"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, LineChart, Line, ReferenceLine,
} from "recharts";
import { useState, useEffect, useCallback } from "react";
import { BarChart2, TrendingUp, ChevronDown } from "lucide-react";

// ─── Types ────────────────────────────────────────────────

interface ChartDataPoint {
  label: string;
  pemasukan: number;
  pengeluaran: number;
  net: number;
}

// ─── Helpers ─────────────────────────────────────────────

const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const YEARS = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

function formatRpShort(val: number) {
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}jt`;
  if (Math.abs(val) >= 1_000) return `${(val / 1_000).toFixed(0)}rb`;
  return String(val);
}

function formatRp(val: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(val);
}

interface TooltipPayloadItem {
  dataKey: string;
  name: string;
  value: number;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1a222f] border border-[#2d3b50] rounded-xl p-3 text-xs shadow-xl">
      <p className="text-gray-300 font-semibold mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-6 py-0.5">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-medium text-white">{formatRp(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────

export default function FinancialChart() {
  const now = new Date();
  const [mode, setMode] = useState<"monthly" | "yearly">("monthly");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  const [data, setData] = useState<ChartDataPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/chart?mode=${mode}&year=${year}&month=${month}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [mode, year, month]);

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchData(); }, [fetchData]);

  const totalPemasukan = data.reduce((s, d) => s + d.pemasukan, 0);
  const totalPengeluaran = data.reduce((s, d) => s + d.pengeluaran, 0);
  const totalNet = totalPemasukan - totalPengeluaran;

  return (
    <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden mt-6">
      {/* ── Header ──────────────────────────────────── */}
      <div className="px-5 py-4 border-b border-[#1e293b] flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-blue-400" />
          <p className="text-sm font-semibold text-white">Grafik Keuangan</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode: Monthly / Yearly */}
          <div className="flex bg-[#0b1016] rounded-lg border border-[#1e293b] p-0.5">
            {(["monthly", "yearly"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  mode === m ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"
                }`}
              >
                {m === "monthly" ? "Bulanan" : "Tahunan"}
              </button>
            ))}
          </div>

          {/* Chart type */}
          <div className="flex bg-[#0b1016] rounded-lg border border-[#1e293b] p-0.5">
            {(["bar", "line"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setChartType(t)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  chartType === t ? "bg-[#1a222f] text-white" : "text-gray-500 hover:text-gray-300"
                }`}
              >
                {t === "bar" ? "Bar" : "Line"}
              </button>
            ))}
          </div>

          {/* Year picker */}
          <div className="relative">
            <select
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value))}
              className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Month picker (only in monthly mode) */}
          {mode === "monthly" && (
            <div className="relative">
              <select
                value={month}
                onChange={(e) => setMonth(parseInt(e.target.value))}
                className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}
        </div>
      </div>

      {/* ── Summary mini cards ────────────────────── */}
      <div className="grid grid-cols-3 divide-x divide-[#1e293b] border-b border-[#1e293b]">
        {[
          { label: "Total Pemasukan", value: totalPemasukan, color: "text-emerald-400" },
          { label: "Total Pengeluaran", value: totalPengeluaran, color: "text-rose-400" },
          { label: "Net", value: totalNet, color: totalNet >= 0 ? "text-blue-400" : "text-orange-400" },
        ].map((c) => (
          <div key={c.label} className="px-5 py-3 text-center">
            <p className="text-[10px] text-gray-500 mb-1">{c.label}</p>
            <p className={`text-sm font-bold ${c.color}`}>{formatRp(c.value)}</p>
          </div>
        ))}
      </div>

      {/* ── Chart area ───────────────────────────── */}
      <div className="p-5">
        {loading ? (
          <div className="h-64 flex items-center justify-center text-gray-600 text-sm gap-2">
            <TrendingUp className="w-5 h-5 animate-pulse" />
            Memuat grafik...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            {chartType === "bar" ? (
              <BarChart data={data} barCategoryGap="30%" barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#6b7280", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={mode === "monthly" ? 4 : 0}
                />
                <YAxis
                  tickFormatter={formatRpShort}
                  tick={{ fill: "#6b7280", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={55}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                <Legend wrapperStyle={{ fontSize: 12, color: "#9ca3af", paddingTop: 12 }} />
                <Bar dataKey="pemasukan" name="Pemasukan" fill="#10b981" radius={[4,4,0,0]} maxBarSize={40} />
                <Bar dataKey="pengeluaran" name="Pengeluaran" fill="#f43f5e" radius={[4,4,0,0]} maxBarSize={40} />
              </BarChart>
            ) : (
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#6b7280", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={mode === "monthly" ? 4 : 0}
                />
                <YAxis
                  tickFormatter={formatRpShort}
                  tick={{ fill: "#6b7280", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={55}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, color: "#9ca3af", paddingTop: 12 }} />
                <ReferenceLine y={0} stroke="#1e293b" />
                <Line dataKey="pemasukan" name="Pemasukan" stroke="#10b981" strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
                <Line dataKey="pengeluaran" name="Pengeluaran" stroke="#f43f5e" strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
                <Line dataKey="net" name="Net" stroke="#60a5fa" strokeWidth={2} strokeDasharray="4 2" dot={false} activeDot={{ r: 5 }} />
              </LineChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

"use client";

import AppShell from "@/components/AppShell";
import Link from "next/link";
import SearchBar from "@/components/SearchBar";
import { useState, useEffect, useCallback } from "react";
import { useResetOnChange } from "@/lib/useResetOnChange";
import {
  ChevronDown, ChevronLeft, ChevronRight,
  Loader2, TrendingUp, X,
} from "lucide-react";

const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const YEARS  = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

const STATUS_COLOR: Record<string, string> = {
  LUNAS:       "text-emerald-400 bg-emerald-400/10",
  BELUM_LUNAS: "text-rose-400   bg-rose-400/10",
  SEBAGIAN:    "text-yellow-400 bg-yellow-400/10",
};

function formatRp(v: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency", currency: "IDR", maximumFractionDigits: 0,
  }).format(v);
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

interface Row {
  id: string; tanggal: string; keterangan: string; liniBisnis: string;
  akunTujuan: string; mataUang: string; total: number; diterima: number;
  sisa: number; status: string; jumlahPembayaran: number; catatan: string | null;
  totalIdr?: number; diterimaIdr?: number; sisaIdr?: number;
}
interface Meta {
  total: number; page: number; totalPages: number;
  totalInvoiced: number; totalDiterima: number; totalSisa: number;
}
interface Options { liniBisnis: string[]; akunTujuan: string[]; mataUang: string[]; }

// ── Reusable select dropdown ──────────────────────────────

function FilterSelect({
  label, value, onChange, options, accentColor = "blue",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  accentColor?: string;
}) {
  return (
    <div className="relative flex items-center">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none bg-[#111823] border text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none cursor-pointer transition-colors ${
          value
            ? `border-${accentColor}-500 text-${accentColor}-300`
            : "border-[#1e293b] focus:border-emerald-500"
        }`}
      >
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────

export default function DetailPemasukanPage() {
  const now = new Date();
  const [year,        setYear]        = useState(now.getFullYear());
  const [month,       setMonth]       = useState(now.getMonth());
  const [page,        setPage]        = useState(1);
  const [liniBisnis,  setLiniBisnis]  = useState("");
  const [akunTujuan,  setAkunTujuan]  = useState("");
  const [mataUang,    setMataUang]    = useState("");
  const [search,      setSearch]      = useState("");
  const [rows,        setRows]        = useState<Row[]>([]);
  const [meta,        setMeta]        = useState<Meta | null>(null);
  const [options,     setOptions]     = useState<Options>({ liniBisnis: [], akunTujuan: [], mataUang: [] });
  const [loading,     setLoading]     = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year:  String(year),
        month: String(month),
        page:  String(page),
        limit: "25",
      });
      if (liniBisnis) params.set("liniBisnis", liniBisnis);
      if (akunTujuan) params.set("akunTujuan", akunTujuan);
      if (mataUang)   params.set("mataUang",   mataUang);
      if (search)     params.set("q",           search);

      const res = await fetch(`/api/detail/pemasukan?${params}`);
      if (res.ok) {
        const d = await res.json();
        setRows(d.data);
        setMeta(d.meta);
        // Update options hanya kalau tidak ada filter aktif
        // supaya dropdown tidak mengecil saat filter dipasang
        if (!liniBisnis && !akunTujuan && !mataUang && !search) setOptions(d.options);
      }
    } finally {
      setLoading(false);
    }
  }, [year, month, page, liniBisnis, akunTujuan, mataUang, search]);

  // Reset page kalau filter berubah (dijalankan saat render, bukan efek — hindari cascading render)
  useResetOnChange([year, month, liniBisnis, akunTujuan, mataUang, search], () => setPage(1));

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchData(); }, [year, month, page, liniBisnis, akunTujuan, mataUang, search, fetchData]);

  const hasActiveFilter = liniBisnis || akunTujuan || mataUang || search;

  return (
    <AppShell title="Detail Pemasukan" description="Rincian seluruh transaksi pemasukan">

      {/* ── Back ──────────────────────────────────────── */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors text-sm mb-6"
      >
        <ChevronLeft className="w-4 h-4" /> Kembali ke Dashboard
      </Link>

      {/* ── Filter Bar ────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl px-5 py-4 mb-6 flex flex-wrap items-center gap-3">
        {/* Bulan */}
        <div className="relative">
          <select
            value={month}
            onChange={(e) => setMonth(parseInt(e.target.value))}
            className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Tahun */}
        <div className="relative">
          <select
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value))}
            className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Divider */}
        <div className="w-px h-6 bg-[#1e293b]" />

        {/* Lini Bisnis */}
        <FilterSelect
          label="Semua Lini Bisnis"
          value={liniBisnis}
          onChange={setLiniBisnis}
          options={options.liniBisnis}
          accentColor="emerald"
        />

        {/* Akun Tujuan */}
        <FilterSelect
          label="Semua Akun Tujuan"
          value={akunTujuan}
          onChange={setAkunTujuan}
          options={options.akunTujuan}
          accentColor="blue"
        />

        {/* Mata Uang */}
        <FilterSelect
          label="Semua Mata Uang"
          value={mataUang}
          onChange={setMataUang}
          options={options.mataUang}
          accentColor="yellow"
        />

        {/* Search */}
        <SearchBar
          suggestUrl="/api/detail/pemasukan"
          extraParams={{ year: String(year), month: String(month) }}
          placeholder="Cari keterangan..."
          value={search}
          onChange={setSearch}
          accentColor="emerald"
        />

        {/* Reset semua filter */}
        {hasActiveFilter && (
          <button
            onClick={() => { setLiniBisnis(""); setAkunTujuan(""); setMataUang(""); setSearch(""); }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-rose-400 hover:text-white border border-rose-400/30 hover:bg-rose-400/10 rounded-lg transition-colors"
          >
            <X className="w-3 h-3" /> Reset Filter
          </button>
        )}

        {/* Jumlah hasil */}
        {meta && (
          <span className="text-xs text-gray-600 ml-auto">
            {meta.total} transaksi ditemukan
          </span>
        )}
      </div>

      {/* ── Summary Cards ──────────────────────────────── */}
      {meta && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total Ditagihkan", value: meta.totalInvoiced, color: "text-gray-300",   border: "border-[#1e293b]",    isCount: false },
            { label: "Total Diterima",   value: meta.totalDiterima, color: "text-emerald-400", border: "border-emerald-400/20", isCount: false },
            { label: "Total Sisa",       value: meta.totalSisa,     color: "text-rose-400",    border: "border-rose-400/20",    isCount: false },
            { label: "Transaksi",        value: meta.total,         color: "text-blue-400",    border: "border-blue-400/20",    isCount: true },
          ].map((c) => (
            <div key={c.label} className={`bg-[#111823] border ${c.border} rounded-xl p-4`}>
              <p className="text-xs text-gray-500 mb-1">{c.label}</p>
              <p className={`text-lg font-bold ${c.color}`}>
                {c.isCount ? `${c.value}x` : formatRp(c.value as number)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* ── Tabel ──────────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e293b] flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <p className="text-sm font-semibold text-white">
            Transaksi Pemasukan — {MONTHS[month]} {year}
            {liniBisnis && <span className="text-emerald-400 ml-1">· {liniBisnis}</span>}
            {akunTujuan  && <span className="text-blue-400   ml-1">· {akunTujuan}</span>}
            {mataUang    && <span className="text-yellow-400 ml-1">· {mataUang}</span>}
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-2 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat data...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-600">
            <TrendingUp className="w-10 h-10 mb-3" />
            <p className="text-sm">Tidak ada data pemasukan pada filter ini.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1e293b]">
                  {["Tanggal","Keterangan","Lini Bisnis","Akun Tujuan","Total","Diterima","Sisa","Status"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-gray-500 font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors">
                    <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{formatDate(r.tanggal)}</td>
                    <td className="px-4 py-3 text-gray-200 max-w-[200px] truncate">{r.keterangan}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-400/10 text-emerald-300 whitespace-nowrap">
                        {r.liniBisnis || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-blue-400/10 text-blue-300 whitespace-nowrap">
                        {r.akunTujuan || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-300 whitespace-nowrap">
                      {r.mataUang !== "IDR" ? (
                        <div className="flex flex-col">
                          <span className="text-[10px] text-gray-500">{r.mataUang} {new Intl.NumberFormat('en-US').format(Number(r.total))}</span>
                          <span>{formatRp(r.totalIdr || Number(r.total))}</span>
                        </div>
                      ) : (
                        formatRp(Number(r.total))
                      )}
                    </td>
                    <td className="px-4 py-3 text-emerald-400 font-medium whitespace-nowrap">
                      {r.mataUang !== "IDR" ? (
                        <div className="flex flex-col">
                          <span className="text-[10px] text-emerald-500/50">{r.mataUang} {new Intl.NumberFormat('en-US').format(Number(r.diterima))}</span>
                          <span>{formatRp(r.diterimaIdr || Number(r.diterima))}</span>
                        </div>
                      ) : (
                        formatRp(Number(r.diterima))
                      )}
                    </td>
                    <td className="px-4 py-3 text-rose-400 whitespace-nowrap">
                      {r.mataUang !== "IDR" ? (
                        <div className="flex flex-col">
                          <span className="text-[10px] text-rose-500/50">{r.mataUang} {new Intl.NumberFormat('en-US').format(Number(r.sisa))}</span>
                          <span>{formatRp(r.sisaIdr || Number(r.sisa))}</span>
                        </div>
                      ) : (
                        formatRp(Number(r.sisa))
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${STATUS_COLOR[r.status] ?? "text-gray-400 bg-gray-400/10"}`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-[#1e293b] flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Halaman {meta.page} dari {meta.totalPages} ({meta.total} transaksi)
            </p>
            <div className="flex gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: Math.min(5, meta.totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(meta.totalPages - 4, page - 2)) + i;
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${
                      p === page ? "bg-emerald-600 text-white" : "text-gray-400 hover:text-white hover:bg-[#1a222f]"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={page === meta.totalPages}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

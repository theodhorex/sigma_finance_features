"use client";

import AppShell from "@/components/AppShell";
import Link from "next/link";
import SearchBar from "@/components/SearchBar";
import { useState, useEffect, useCallback } from "react";
import { useResetOnChange } from "@/lib/useResetOnChange";
import {
  ChevronDown, ChevronLeft, ChevronRight,
  Loader2, TrendingDown, X,
} from "lucide-react";

const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const YEARS  = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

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
  id: string; tanggal: string; nama: string; kategori: string;
  sumberAkun: string; mataUang: string; nominal: number;
  project: string | null; catatan: string | null;
}
interface Meta {
  total: number; page: number; totalPages: number; totalNominal: number;
}
interface Options { kategori: string[]; sumberAkun: string[]; mataUang: string[]; }

// ── Reusable filter select ────────────────────────────────

function FilterSelect({
  label, value, onChange, options, accentColor = "rose",
}: {
  label: string; value: string;
  onChange: (v: string) => void;
  options: string[]; accentColor?: string;
}) {
  return (
    <div className="relative flex items-center">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none bg-[#0b1016] border text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none cursor-pointer transition-colors ${
          value
            ? `border-${accentColor}-500`
            : "border-[#1e293b] focus:border-rose-500"
        }`}
      >
        <option value="">{label}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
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

export default function DetailPengeluaranPage() {
  const now = new Date();
  const [year,       setYear]       = useState(now.getFullYear());
  const [month,      setMonth]      = useState(now.getMonth());
  const [page,       setPage]       = useState(1);
  const [kategori,   setKategori]   = useState("");
  const [sumberAkun, setSumberAkun] = useState("");
  const [mataUang,   setMataUang]   = useState("");
  const [search,     setSearch]     = useState("");
  const [rows,       setRows]       = useState<Row[]>([]);
  const [meta,       setMeta]       = useState<Meta | null>(null);
  const [options,    setOptions]    = useState<Options>({ kategori: [], sumberAkun: [], mataUang: [] });
  const [loading,    setLoading]    = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year:  String(year),
        month: String(month),
        page:  String(page),
        limit: "25",
      });
      if (kategori)   params.set("kategori",   kategori);
      if (sumberAkun) params.set("sumberAkun", sumberAkun);
      if (mataUang)   params.set("mataUang",   mataUang);
      if (search)     params.set("q",           search);

      const res = await fetch(`/api/detail/pengeluaran?${params}`);
      if (res.ok) {
        const d = await res.json();
        setRows(d.data);
        setMeta(d.meta);
        if (!kategori && !sumberAkun && !mataUang && !search) setOptions(d.options);
      }
    } finally {
      setLoading(false); }
  }, [year, month, page, kategori, sumberAkun, mataUang, search]);

  useResetOnChange([year, month, kategori, sumberAkun, mataUang, search], () => setPage(1));

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchData(); }, [year, month, page, kategori, sumberAkun, mataUang, search, fetchData]);

  const hasFilter = kategori || sumberAkun || mataUang || search;

  return (
    <AppShell title="Detail Pengeluaran" description="Rincian seluruh transaksi pengeluaran">

      {/* Back */}
      <Link href="/" className="inline-flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors text-sm mb-6">
        <ChevronLeft className="w-4 h-4" /> Kembali ke Dashboard
      </Link>

      {/* ── Filter Bar ──────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl px-5 py-4 mb-6 flex flex-wrap items-center gap-3">
        {/* Bulan */}
        <div className="relative">
          <select value={month} onChange={(e) => setMonth(parseInt(e.target.value))}
            className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-rose-500 cursor-pointer">
            {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Tahun */}
        <div className="relative">
          <select value={year} onChange={(e) => setYear(parseInt(e.target.value))}
            className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-rose-500 cursor-pointer">
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        <div className="w-px h-6 bg-[#1e293b]" />

        {/* Kategori */}
        <FilterSelect label="Semua Kategori"   value={kategori}   onChange={setKategori}   options={options.kategori}   accentColor="rose"   />
        {/* Sumber Akun */}
        <FilterSelect label="Semua Sumber Akun" value={sumberAkun} onChange={setSumberAkun} options={options.sumberAkun} accentColor="orange" />
        {/* Mata Uang */}
        <FilterSelect label="Semua Mata Uang"  value={mataUang}   onChange={setMataUang}   options={options.mataUang}   accentColor="yellow" />

        {/* Search */}
        <SearchBar
          suggestUrl="/api/detail/pengeluaran"
          extraParams={{ year: String(year), month: String(month) }}
          placeholder="Cari nama transaksi..."
          value={search}
          onChange={setSearch}
          accentColor="rose"
        />

        {hasFilter && (
          <button
            onClick={() => { setKategori(""); setSumberAkun(""); setMataUang(""); setSearch(""); }}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-rose-400 hover:text-white border border-rose-400/30 hover:bg-rose-400/10 rounded-lg transition-colors"
          >
            <X className="w-3 h-3" /> Reset Filter
          </button>
        )}

        {meta && (
          <span className="text-xs text-gray-600 ml-auto">
            {meta.total} transaksi ditemukan
          </span>
        )}
      </div>

      {/* ── Summary Cards ───────────────────────────────── */}
      {meta && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div className="bg-[#111823] border border-rose-400/20 rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">Total Pengeluaran</p>
            <p className="text-2xl font-bold text-rose-400">{formatRp(meta.totalNominal)}</p>
          </div>
          <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">Jumlah Transaksi</p>
            <p className="text-2xl font-bold text-gray-300">{meta.total}x</p>
          </div>
        </div>
      )}

      {/* ── Tabel ───────────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e293b] flex items-center gap-2 flex-wrap">
          <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
          <p className="text-sm font-semibold text-white">
            Transaksi Pengeluaran — {MONTHS[month]} {year}
          </p>
          {kategori   && <span className="text-[11px] px-2 py-0.5 rounded-md bg-rose-400/10   text-rose-300">{kategori}</span>}
          {sumberAkun && <span className="text-[11px] px-2 py-0.5 rounded-md bg-orange-400/10 text-orange-300">{sumberAkun}</span>}
          {mataUang   && <span className="text-[11px] px-2 py-0.5 rounded-md bg-yellow-400/10 text-yellow-300">{mataUang}</span>}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-2 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" /><span className="text-sm">Memuat data...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-600">
            <TrendingDown className="w-10 h-10 mb-3" />
            <p className="text-sm">Tidak ada data pengeluaran pada filter ini.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1e293b]">
                  {["Tanggal","Nama Transaksi","Kategori","Sumber Akun","Mata Uang","Nominal","Catatan"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-gray-500 font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors">
                    <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{formatDate(r.tanggal)}</td>
                    <td className="px-4 py-3 text-gray-200 max-w-[180px] truncate">{r.nama}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-rose-400/10 text-rose-300 whitespace-nowrap">
                        {r.kategori || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-orange-400/10 text-orange-300 whitespace-nowrap">
                        {r.sumberAkun || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-yellow-400/10 text-yellow-300">
                        {r.mataUang || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-rose-400 font-medium whitespace-nowrap">{formatRp(Number(r.nominal))}</td>
                    <td className="px-4 py-3 text-gray-500 max-w-[140px] truncate">{r.catatan ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-[#1e293b] flex items-center justify-between">
            <p className="text-xs text-gray-500">Halaman {meta.page} dari {meta.totalPages} ({meta.total} transaksi)</p>
            <div className="flex gap-1">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: Math.min(5, meta.totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(meta.totalPages - 4, page - 2)) + i;
                return (
                  <button key={p} onClick={() => setPage(p)}
                    className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${p === page ? "bg-rose-600 text-white" : "text-gray-400 hover:text-white hover:bg-[#1a222f]"}`}>
                    {p}
                  </button>
                );
              })}
              <button onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))} disabled={page === meta.totalPages}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

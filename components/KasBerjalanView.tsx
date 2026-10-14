"use client";

import React, { useState, useEffect, useCallback } from "react";
import SearchBar from "@/components/SearchBar";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  Wallet,
  X,
  FileSpreadsheet,
} from "lucide-react";

const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const YEARS = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

function formatRp(v: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(v);
}

function formatDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

type KasType = "ALL" | "MASUK" | "KELUAR" | "MUTASI";

export interface KasItem {
  id: string;
  sourceId: string;
  tanggal: string;
  deskripsi: string;
  kategori: string;
  akun: string;
  tipe: "MASUK" | "KELUAR" | "MUTASI";
  nominalMasuk: number;
  nominalKeluar: number;
  nominalMutasi: number;
  mataUang: string;
  nominalAsli: number;
  status: string;
  catatan: string | null;
  saldoBerjalan?: number;
}

interface KasMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalMasuk: number;
  totalKeluar: number;
  netKas: number;
  saldoAkhir: number;
  totalMutasi: number;
  countMasuk: number;
  countKeluar: number;
  countMutasi: number;
}

interface KasOptions {
  accounts: string[];
  years: number[];
}

export default function KasBerjalanView() {
  const [year, setYear] = useState<string>("");
  const [month, setMonth] = useState<string>("");
  const [type, setType] = useState<KasType>("ALL");
  const [akun, setAkun] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  const [rows, setRows] = useState<KasItem[]>([]);
  const [meta, setMeta] = useState<KasMeta | null>(null);
  const [options, setOptions] = useState<KasOptions>({ accounts: [], years: [] });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "25",
          type,
        });

        if (year) params.set("year", year);
        if (month !== "") params.set("month", month);
        if (akun) params.set("akun", akun);
        if (search) params.set("q", search);

        const res = await fetch(`/api/detail/aset/kas-berjalan?${params.toString()}`);
        if (res.ok && isMounted) {
          const d = await res.json();
          setRows(d.data || []);
          setMeta(d.meta || null);
          if (d.options) {
            setOptions(d.options);
          }
        }
      } catch (err) {
        console.error("Gagal memuat data kas berjalan:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [page, year, month, type, akun, search]);

  const hasFilter = Boolean(year || month !== "" || type !== "ALL" || akun || search);

  const resetAllFilters = () => {
    setYear("");
    setMonth("");
    setType("ALL");
    setAkun("");
    setSearch("");
    setPage(1);
  };

  const handleMonthChange = (val: string) => {
    setMonth(val);
    setPage(1);
  };

  const handleYearChange = (val: string) => {
    setYear(val);
    setPage(1);
  };

  const handleTypeChange = (val: KasType) => {
    setType(val);
    setPage(1);
  };

  const handleAkunChange = (val: string) => {
    setAkun(val);
    setPage(1);
  };

  const handleSearchChange = (val: string) => {
    setSearch(val);
    setPage(1);
  };

  return (
    <div>
      {/* ── Filter Bar ────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          {/* Filter Bulan */}
          <div className="relative">
            <select
              value={month}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="appearance-none bg-[#111823] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">Semua Bulan</option>
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Filter Tahun */}
          <div className="relative">
            <select
              value={year}
              onChange={(e) => handleYearChange(e.target.value)}
              className="appearance-none bg-[#111823] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">Semua Tahun</option>
              {(options.years.length > 0 ? options.years : YEARS).map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Filter Akun Kas / Bank */}
          <div className="relative">
            <select
              value={akun}
              onChange={(e) => handleAkunChange(e.target.value)}
              className="appearance-none bg-[#111823] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-blue-500 cursor-pointer max-w-[200px]"
            >
              <option value="">Semua Akun / Rekening</option>
              {options.accounts.map((acc) => (
                <option key={acc} value={acc}>
                  {acc}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* SearchBar */}
          <SearchBar
            suggestUrl="/api/detail/aset/kas-berjalan"
            placeholder="Cari transaksi kas / deskripsi..."
            value={search}
            onChange={handleSearchChange}
            accentColor="emerald"
          />

          {hasFilter && (
            <button
              onClick={resetAllFilters}
              className="flex items-center gap-1.5 px-3 py-2 text-xs text-blue-400 hover:text-white border border-blue-400/30 hover:bg-blue-400/10 rounded-lg transition-colors"
            >
              <X className="w-3 h-3" /> Reset Filter
            </button>
          )}
        </div>

        {/* Counter Info */}
        {meta && (
          <p className="text-xs text-gray-400">
            Total <span className="text-white font-semibold">{meta.total}</span> transaksi kas
          </p>
        )}
      </div>

      {/* ── Type Filter Pills ──────────────────────────────────── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-6">
        {[
          { key: "ALL", label: "Semua Transaksi", count: meta?.total },
          { key: "MASUK", label: "Kas Masuk", count: meta?.countMasuk, color: "text-emerald-400" },
          { key: "KELUAR", label: "Kas Keluar", count: meta?.countKeluar, color: "text-rose-400" },
          { key: "MUTASI", label: "Mutasi Internal", count: meta?.countMutasi, color: "text-amber-400" },
        ].map((tab) => {
          const active = type === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => handleTypeChange(tab.key as KasType)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? "bg-emerald-600 text-white shadow-sm shadow-emerald-500/20"
                  : "bg-[#111823] text-gray-400 hover:text-white border border-[#1e293b]"
              }`}
            >
              <span className={!active && tab.color ? tab.color : ""}>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    active ? "bg-white/20 text-white" : "bg-[#1a222f] text-gray-400"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Summary KPI Cards ─────────────────────────────────── */}
      {meta && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {/* Kas Masuk */}
          <div className="bg-[#111823] border border-emerald-500/20 bg-emerald-500/5 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-emerald-300">Total Kas Masuk</p>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-lg font-bold text-emerald-400">{formatRp(meta.totalMasuk)}</p>
            <p className="text-[11px] text-gray-500 mt-1">
              {meta.countMasuk} transaksi penerimaan kas
            </p>
          </div>

          {/* Kas Keluar */}
          <div className="bg-[#111823] border border-rose-500/20 bg-rose-500/5 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-rose-300">Total Kas Keluar</p>
              <TrendingDown className="w-4 h-4 text-rose-400" />
            </div>
            <p className="text-lg font-bold text-rose-400">{formatRp(meta.totalKeluar)}</p>
            <p className="text-[11px] text-gray-500 mt-1">
              {meta.countKeluar} transaksi pengeluaran operasional
            </p>
          </div>

          {/* Arus Kas Bersih / Saldo */}
          <div className="bg-[#111823] border border-blue-500/20 bg-blue-500/5 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-blue-300">Saldo Kas Berjalan (Net)</p>
              <Wallet className="w-4 h-4 text-blue-400" />
            </div>
            <p
              className={`text-lg font-bold ${
                meta.netKas >= 0 ? "text-blue-400" : "text-rose-400"
              }`}
            >
              {formatRp(meta.netKas)}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Posisi likuiditas kas aktif saat ini</p>
          </div>

          {/* Mutasi Kas Internal */}
          <div className="bg-[#111823] border border-amber-500/20 bg-amber-500/5 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-amber-300">Mutasi Kas Internal</p>
              <ArrowLeftRight className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-lg font-bold text-amber-400">{formatRp(meta.totalMutasi)}</p>
            <p className="text-[11px] text-gray-500 mt-1">
              {meta.countMutasi} kali pergeseran saldo antar rekening
            </p>
          </div>
        </div>
      )}

      {/* ── Tabel Kas Berjalan ────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <p className="text-sm font-semibold text-white">
              Buku Kas Berjalan (Aset Lancar)
              {year && <span className="text-emerald-400 ml-1.5 font-normal">· Tahun {year}</span>}
              {month !== "" && (
                <span className="text-emerald-400 ml-1.5 font-normal">
                  · {MONTHS[parseInt(month, 10)]}
                </span>
              )}
              {akun && <span className="text-blue-400 ml-1.5 font-normal">· Akun: {akun}</span>}
            </p>
          </div>
          {meta && <span className="text-xs text-gray-500">{meta.total} transaksi tercatat</span>}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 gap-2 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat data kas berjalan...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-600">
            <FileSpreadsheet className="w-10 h-10 mb-3" />
            <p className="text-sm">Tidak ada transaksi kas yang cocok dengan filter ini.</p>
            {hasFilter && (
              <button
                onClick={resetAllFilters}
                className="mt-3 text-xs text-blue-400 hover:underline"
              >
                Hapus semua filter
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1e293b]">
                  <th className="text-left px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Tanggal
                  </th>
                  <th className="text-left px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Deskripsi & Keterangan Transaksi
                  </th>
                  <th className="text-left px-3 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Kategori / Lini Bisnis
                  </th>
                  <th className="text-left px-3 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Akun Kas / Bank
                  </th>
                  <th className="text-center px-3 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Tipe
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Kas Masuk (+)
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Kas Keluar (-)
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Saldo Berjalan
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors"
                    >
                      {/* Tanggal */}
                      <td className="px-4 py-3 whitespace-nowrap text-gray-300">
                        {formatDate(r.tanggal)}
                      </td>

                      {/* Deskripsi */}
                      <td className="px-4 py-3 max-w-[280px]">
                        <p className="text-gray-200 font-medium leading-snug">{r.deskripsi}</p>
                        {r.catatan && (
                          <p className="text-gray-500 text-[10px] mt-0.5 truncate" title={r.catatan}>
                            Catatan: {r.catatan}
                          </p>
                        )}
                        {r.mataUang && r.mataUang.toUpperCase() === "USD" && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-mono text-blue-300 bg-blue-500/10 border border-blue-500/20">
                            USD {r.nominalAsli}
                          </span>
                        )}
                      </td>

                      {/* Kategori / Lini Bisnis */}
                      <td className="px-3 py-3 whitespace-nowrap text-gray-400">
                        <span className="px-2 py-0.5 rounded-md bg-[#1a222f] border border-[#2a3649] text-[11px] text-gray-300">
                          {r.kategori}
                        </span>
                      </td>

                      {/* Akun Kas / Bank */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="font-mono text-xs text-blue-300 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                          {r.akun || "—"}
                        </span>
                      </td>

                      {/* Tipe Badge */}
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {r.tipe === "MASUK" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
                            <TrendingUp className="w-3 h-3" /> Kas Masuk
                          </span>
                        )}
                        {r.tipe === "KELUAR" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/20">
                            <TrendingDown className="w-3 h-3" /> Kas Keluar
                          </span>
                        )}
                        {r.tipe === "MUTASI" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20">
                            <ArrowLeftRight className="w-3 h-3" /> Mutasi
                          </span>
                        )}
                      </td>

                      {/* Kas Masuk (+) */}
                      <td className="px-4 py-3 text-right font-medium whitespace-nowrap">
                        {r.nominalMasuk > 0 ? (
                          <span className="text-emerald-400 font-semibold">
                            +{formatRp(r.nominalMasuk)}
                          </span>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </td>

                      {/* Kas Keluar (-) */}
                      <td className="px-4 py-3 text-right font-medium whitespace-nowrap">
                        {r.nominalKeluar > 0 ? (
                          <span className="text-rose-400 font-semibold">
                            -{formatRp(r.nominalKeluar)}
                          </span>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </td>

                      {/* Saldo Berjalan */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={`font-mono font-bold ${
                            (r.saldoBerjalan ?? 0) >= 0 ? "text-gray-200" : "text-rose-400"
                          }`}
                        >
                          {r.saldoBerjalan !== undefined ? formatRp(r.saldoBerjalan) : "—"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination ──────────────────────────────────────── */}
        {meta && meta.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-[#1e293b] flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Halaman {meta.page} dari {meta.totalPages} ({meta.total} transaksi)
            </p>
            <div className="flex gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: Math.min(5, meta.totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(meta.totalPages - 4, page - 2)) + i;
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      p === page
                        ? "bg-emerald-600 text-white"
                        : "text-gray-400 hover:text-white hover:bg-[#1a222f]"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={page === meta.totalPages}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

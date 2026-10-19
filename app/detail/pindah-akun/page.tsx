"use client";

import AppShell from "@/components/AppShell";
import Link from "next/link";
import SearchBar from "@/components/SearchBar";
import { useState, useEffect, useCallback } from "react";
import { useResetOnChange } from "@/lib/useResetOnChange";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  ArrowLeftRight,
  ArrowRight,
  X,
  Download,
} from "lucide-react";

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const YEARS = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

function formatRp(v: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(v);
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

interface Row {
  id: string;
  tanggal: string;
  dariAkun: string;
  mataUangAsal: string;
  keAkun: string;
  mataUangTujuan: string;
  nominal: number;
  catatan: string | null;
}

interface Meta {
  total: number;
  page: number;
  totalPages: number;
  totalNominal: number;
}

interface Options {
  dariAkun: string[];
  keAkun: string[];
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  accentColor = "amber",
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
        className={`appearance-none bg-[#0b1016] border text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none cursor-pointer transition-colors ${
          value
            ? `border-${accentColor}-500`
            : "border-[#1e293b] focus:border-amber-500"
        }`}
      >
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

export default function DetailPindahAkunPage() {
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth());
  const [page, setPage] = useState(1);
  const [dariAkun, setDariAkun] = useState("");
  const [keAkun, setKeAkun] = useState("");
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);

  const [rows, setRows] = useState<Row[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [options, setOptions] = useState<Options>({ dariAkun: [], keAkun: [] });
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year: String(year),
        month: String(month),
        page: String(page),
        limit: "25",
      });
      if (dariAkun) params.set("dariAkun", dariAkun);
      if (keAkun) params.set("keAkun", keAkun);
      if (search) params.set("q", search);

      const res = await fetch(`/api/detail/pindah-akun?${params}`);
      if (res.ok) {
        const d = await res.json();
        setRows(d.data);
        setMeta(d.meta);
        if (!dariAkun && !keAkun && !search) {
          setOptions(d.options);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [year, month, page, dariAkun, keAkun, search]);

  useResetOnChange([year, month, dariAkun, keAkun, search], () => setPage(1));

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, [year, month, page, dariAkun, keAkun, search, fetchData]);

  const hasFilter = Boolean(dariAkun || keAkun || search);

  const handleExportExcel = () => {
    setExporting(true);
    const params = new URLSearchParams({
      year: String(year),
      month: String(month),
    });
    if (dariAkun) params.set("dariAkun", dariAkun);
    if (keAkun) params.set("keAkun", keAkun);
    window.open(`/api/detail/pindah-akun/export?${params.toString()}`, "_blank");
    setTimeout(() => setExporting(false), 1500);
  };

  return (
    <AppShell
      title="Detail Pindah Akun (Mutasi Kas/Bank)"
      description="Daftar transfer internal dan pergeseran dana antar rekening kas/bank"
    >
      {/* ── Navigasi Kembali ───────────────────────────────── */}
      <div className="flex items-center justify-between mb-6">
        <Link
          href="/"
          className="flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors text-sm"
        >
          <ChevronLeft className="w-4 h-4" /> Kembali ke Dashboard
        </Link>
      </div>

      {/* ── Filter Bar ─────────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          {/* Periode: Bulan & Tahun */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="h-5 w-px bg-[#1e293b] hidden sm:block" />

          {/* Filter Akun Asal */}
          <FilterSelect
            label="Semua Akun Asal"
            value={dariAkun}
            onChange={setDariAkun}
            options={options.dariAkun}
            accentColor="amber"
          />

          {/* Filter Akun Tujuan */}
          <FilterSelect
            label="Semua Akun Tujuan"
            value={keAkun}
            onChange={setKeAkun}
            options={options.keAkun}
            accentColor="amber"
          />

          {/* SearchBar */}
          <SearchBar
            suggestUrl="/api/detail/pindah-akun"
            extraParams={{ year: String(year), month: String(month) }}
            placeholder="Cari akun atau catatan..."
            value={search}
            onChange={setSearch}
            accentColor="amber"
          />

          {/* Tombol Ekspor Excel */}
          <button
            onClick={handleExportExcel}
            disabled={exporting}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg transition-colors shadow-xs disabled:opacity-50"
            title="Unduh data mutasi pindah akun ke Excel (.xlsx)"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Ekspor Excel</span>
          </button>

          {/* Reset Filter */}
          {hasFilter && (
            <button
              onClick={() => {
                setDariAkun("");
                setKeAkun("");
                setSearch("");
              }}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-white px-2 py-1 rounded transition-colors"
            >
              <X className="w-3.5 h-3.5" /> Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* ── Summary Card ───────────────────────────────────── */}
      {meta && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">Total Mutasi Pindah Dana</p>
            <p className="text-lg font-bold text-gray-200">{meta.total} transaksi</p>
            <p className="text-[11px] text-gray-500 mt-1">
              Periode {MONTHS[month]} {year}
            </p>
          </div>

          <div className="bg-[#111823] border border-amber-500/20 bg-amber-500/5 rounded-xl p-4">
            <p className="text-xs text-amber-300 mb-1">Total Volume Dana Dipindahkan</p>
            <p className="text-lg font-bold text-amber-400">{formatRp(meta.totalNominal)}</p>
            <p className="text-[11px] text-gray-500 mt-1">
              Pergeseran saldo internal (netral terhadap Laba/Rugi)
            </p>
          </div>
        </div>
      )}

      {/* ── Tabel Pindah Akun ──────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-amber-400" />
            <p className="text-sm font-semibold text-white">
              Daftar Mutasi Pindah Akun
              <span className="text-amber-400 ml-1.5 font-normal">
                · {MONTHS[month]} {year}
              </span>
            </p>
          </div>
          {meta && <span className="text-xs text-gray-500">{meta.total} transaksi</span>}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 gap-2 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat data...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-600">
            <ArrowLeftRight className="w-10 h-10 mb-3" />
            <p className="text-sm">Tidak ada transaksi pindah akun pada periode ini.</p>
            {hasFilter && (
              <button
                onClick={() => {
                  setDariAkun("");
                  setKeAkun("");
                  setSearch("");
                }}
                className="mt-3 text-xs text-amber-400 hover:underline"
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
                  <th className="text-left px-5 py-3 text-gray-400 font-medium">Tanggal</th>
                  <th className="text-left px-4 py-3 text-gray-400 font-medium">Akun Asal (Sumber)</th>
                  <th className="text-center px-2 py-3 text-gray-400 font-medium">Arah</th>
                  <th className="text-left px-4 py-3 text-gray-400 font-medium">Akun Tujuan</th>
                  <th className="text-right px-5 py-3 text-gray-400 font-medium">Nominal Transfer</th>
                  <th className="text-left px-5 py-3 text-gray-400 font-medium">Catatan / Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors"
                  >
                    <td className="px-5 py-3 text-gray-400 whitespace-nowrap">
                      {formatDate(r.tanggal)}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-200">
                      <span className="px-2 py-1 rounded bg-[#0b1016] border border-[#1e293b]">
                        {r.dariAkun}
                      </span>
                    </td>
                    <td className="px-2 py-3 text-center text-amber-400/80">
                      <ArrowRight className="w-4 h-4 mx-auto" />
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-200">
                      <span className="px-2 py-1 rounded bg-[#0b1016] border border-[#1e293b]">
                        {r.keAkun}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-amber-400 whitespace-nowrap">
                      {formatRp(r.nominal)}
                    </td>
                    <td className="px-5 py-3 text-gray-400 max-w-[240px]">
                      {r.catatan || <span className="text-gray-600 italic">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination ─────────────────────────────────────── */}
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
              {Array.from({ length: meta.totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${
                    p === page
                      ? "bg-amber-600 text-white"
                      : "text-gray-400 hover:text-white hover:bg-[#1a222f]"
                  }`}
                >
                  {p}
                </button>
              ))}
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

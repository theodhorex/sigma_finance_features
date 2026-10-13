"use client";

import AppShell from "@/components/AppShell";
import Link from "next/link";
import SearchBar from "@/components/SearchBar";
import BayarLiabilitasModal from "@/components/BayarLiabilitasModal";
import { useState, useEffect, useCallback } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Landmark,
  X,
  Download,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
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

function formatDate(d: string | null) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatForeign(v: number, mataUang: string) {
  if (mataUang.toUpperCase() === "USD") {
    return `$ ${new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(v)}`;
  }
  return `${mataUang} ${new Intl.NumberFormat("id-ID").format(v)}`;
}

interface Row {
  id: string;
  tanggal: string;
  nama: string;
  kategori: string;
  pihakPemberi: string | null;
  jatuhTempo: string | null;
  nominal: number;
  terbayar: number;
  sisa: number;
  nominalIdr?: number;
  terbayarIdr?: number;
  sisaIdr?: number;
  mataUang: string;
  status: "LUNAS" | "SEBAGIAN" | "BELUM_LUNAS";
  catatan: string | null;
}

interface Meta {
  total: number;
  page: number;
  totalPages: number;
  totalNominal: number;
  totalTerbayar: number;
  totalSisa: number;
}

interface Options {
  kategori: string[];
  status: string[];
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <div className="relative flex items-center">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`appearance-none bg-[#0b1016] border text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none cursor-pointer transition-colors ${
          value ? "border-orange-500 text-orange-300" : "border-[#1e293b] focus:border-orange-500"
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

export default function DetailLiabilitasPage() {
  const now = new Date();
  const [mode, setMode] = useState<"OUTSTANDING" | "ORIGINATION">("OUTSTANDING");
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number | null>(now.getMonth());
  const [page, setPage] = useState(1);
  const [kategori, setKategori] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);

  const [rows, setRows] = useState<Row[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [options, setOptions] = useState<Options>({ kategori: [], status: [] });
  const [loading, setLoading] = useState(true);

  // Modal bayar & notification toast
  const [selectedLiabilitas, setSelectedLiabilitas] = useState<Row | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        mode,
        year: String(year),
        page: String(page),
        limit: "25",
      });
      if (month !== null) params.set("month", String(month));
      if (kategori) params.set("kategori", kategori);
      if (status) params.set("status", status);
      if (search) params.set("q", search);

      const res = await fetch(`/api/detail/liabilitas?${params}`);
      if (res.ok) {
        const d = await res.json();
        setRows(d.data);
        setMeta(d.meta);
        if (!kategori && !status && !search) {
          setOptions(d.options);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [mode, year, month, page, kategori, status, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleModeChange = (newMode: "OUTSTANDING" | "ORIGINATION") => {
    setLoading(true);
    setMode(newMode);
    setPage(1);
  };

  const handleYearChange = (y: number) => {
    setLoading(true);
    setYear(y);
    setPage(1);
  };

  const handleMonthChange = (m: number | null) => {
    setLoading(true);
    setMonth(m);
    setPage(1);
  };

  const handleKategoriChange = (k: string) => {
    setLoading(true);
    setKategori(k);
    setPage(1);
  };

  const handleStatusChange = (s: string) => {
    setLoading(true);
    setStatus(s);
    setPage(1);
  };

  const handleSearchChange = (q: string) => {
    setLoading(true);
    setSearch(q);
    setPage(1);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams({
        mode,
        year: String(year),
      });
      if (month !== null) params.set("month", String(month));
      if (kategori) params.set("kategori", kategori);
      if (status) params.set("status", status);
      if (search) params.set("q", search);

      const url = `/api/detail/liabilitas/export?${params.toString()}`;
      const a = document.createElement("a");
      a.href = url;
      const mLabel = month !== null ? String(month + 1).padStart(2, "0") : "Semua";
      a.download = `Liabilitas_${mode}_${year}_${mLabel}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setExporting(false);
    }
  };

  const hasFilter = Boolean(kategori || status || search);

  return (
    <AppShell
      title="Detail Liabilitas"
      description="Rincian seluruh kewajiban, hutang usaha, dan pelunasan pinjaman"
    >
      {/* ── Back to Dashboard ─────────────────────────── */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors text-sm mb-6"
      >
        <ChevronLeft className="w-4 h-4" /> Kembali ke Dashboard
      </Link>

      {/* ── Toast Notification ─────────────────────────── */}
      {toastMsg && (
        <div className="mb-6 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{toastMsg}</span>
          </div>
          <button onClick={() => setToastMsg(null)} className="text-gray-400 hover:text-white p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── Summary Cards ─────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-5">
          <p className="text-xs text-gray-400 font-medium">Total Pokok Kewajiban</p>
          <p className="text-xl font-bold text-white mt-1">
            {formatRp(meta?.totalNominal ?? 0)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            {meta?.total ?? 0} kewajiban tercatat
          </p>
        </div>

        <div className="bg-[#111823] border border-emerald-500/20 rounded-xl p-5">
          <p className="text-xs text-gray-400 font-medium">Sudah Terbayar / Cicilan</p>
          <p className="text-xl font-bold text-emerald-400 mt-1">
            {formatRp(meta?.totalTerbayar ?? 0)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Pelunasan tercatat
          </p>
        </div>

        <div className="bg-[#111823] border border-orange-500/20 rounded-xl p-5">
          <p className="text-xs text-gray-400 font-medium">Sisa Pokok Hutang</p>
          <p className="text-xl font-bold text-orange-400 mt-1">
            {formatRp(meta?.totalSisa ?? 0)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
            Kewajiban aktif neraca
          </p>
        </div>

        <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-5">
          <p className="text-xs text-gray-400 font-medium">Rasio Pelunasan</p>
          <p className="text-xl font-bold text-blue-400 mt-1">
            {meta && meta.totalNominal > 0
              ? `${Math.round((meta.totalTerbayar / meta.totalNominal) * 100)}%`
              : "0%"}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            Persentase hutang terselesaikan
          </p>
        </div>
      </div>

      {/* ── Mode Toggle Tabs ───────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="inline-flex p-1 bg-[#111823] border border-[#1e293b] rounded-xl">
          <button
            onClick={() => handleModeChange("OUTSTANDING")}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-all flex items-center gap-2 ${
              mode === "OUTSTANDING"
                ? "bg-orange-500/20 text-orange-400 border border-orange-500/30 shadow-sm"
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-orange-400" />
            Kewajiban Berjalan (Outstanding)
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1e293b] text-gray-400">
              Neraca
            </span>
          </button>
          <button
            onClick={() => handleModeChange("ORIGINATION")}
            className={`px-4 py-2 text-xs font-medium rounded-lg transition-all flex items-center gap-2 ${
              mode === "ORIGINATION"
                ? "bg-blue-500/20 text-blue-400 border border-blue-500/30 shadow-sm"
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            Pencatatan Baru (Periode Ini)
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1e293b] text-gray-400">
              Transaksi
            </span>
          </button>
        </div>

        <p className="text-xs text-gray-400">
          {mode === "OUTSTANDING"
            ? "Menampilkan seluruh kewajiban aktif yang belum lunas per akhir periode terpilih."
            : "Menampilkan hutang/kewajiban yang dicatat dalam rentang periode terpilih."}
        </p>
      </div>

      {/* ── Filter Bar ────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl px-5 py-4 mb-6 flex flex-wrap items-center gap-3">
        {/* Bulan */}
        <div className="relative">
          <select
            value={month === null ? "ALL" : month}
            onChange={(e) => {
              const val = e.target.value;
              handleMonthChange(val === "ALL" ? null : parseInt(val, 10));
            }}
            className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-orange-500 cursor-pointer"
          >
            <option value="ALL">Semua Bulan</option>
            {MONTHS.map((m, i) => (
              <option key={i} value={i}>
                {m}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Tahun */}
        <div className="relative">
          <select
            value={year}
            onChange={(e) => handleYearChange(parseInt(e.target.value, 10))}
            className="appearance-none bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-orange-500 cursor-pointer"
          >
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Kategori Filter */}
        <FilterSelect
          label="Semua Kategori"
          value={kategori}
          onChange={handleKategoriChange}
          options={options.kategori}
        />

        {/* Status Filter */}
        <FilterSelect
          label="Semua Status"
          value={status}
          onChange={handleStatusChange}
          options={options.status}
        />

        {/* Search */}
        <SearchBar
          value={search}
          onChange={handleSearchChange}
          placeholder="Cari kewajiban/kreditor..."
          suggestUrl="/api/detail/liabilitas"
          extraParams={{
            mode,
            year: String(year),
            ...(month !== null ? { month: String(month) } : {}),
            ...(kategori ? { kategori } : {}),
            ...(status ? { status } : {}),
          }}
          accentColor="orange"
        />

        {/* Reset */}
        {hasFilter && (
          <button
            onClick={() => {
              setLoading(true);
              setKategori("");
              setStatus("");
              setSearch("");
              setPage(1);
            }}
            className="text-xs text-gray-400 hover:text-white transition-colors px-2 py-1.5"
          >
            Reset Filter
          </button>
        )}

        {/* Export Excel */}
        <button
          onClick={handleExport}
          disabled={exporting}
          className="ml-auto flex items-center gap-2 px-3 py-2 bg-[#1a222f] hover:bg-[#253243] text-gray-200 text-xs rounded-lg transition-colors border border-[#1e293b]"
        >
          {exporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5 text-orange-400" />
          )}
          <span>Ekspor Excel</span>
        </button>
      </div>

      {/* ── Table Container ───────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-gray-500 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat data liabilitas...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-600">
            <Landmark className="w-10 h-10 mb-3 text-gray-700" />
            <p className="text-sm font-medium">Tidak ada data liabilitas ditemukan</p>
            <p className="text-xs mt-1">Coba sesuaikan filter pencarian atau unggah data baru</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1e293b] text-gray-400">
                  <th className="text-left px-5 py-3.5 font-medium">Tanggal</th>
                  <th className="text-left px-4 py-3.5 font-medium">Nama Kewajiban</th>
                  <th className="text-left px-4 py-3.5 font-medium">Kategori</th>
                  <th className="text-left px-4 py-3.5 font-medium">Kreditor / Pemberi</th>
                  <th className="text-left px-4 py-3.5 font-medium">Jatuh Tempo</th>
                  <th className="text-right px-4 py-3.5 font-medium">Pokok</th>
                  <th className="text-right px-4 py-3.5 font-medium">Terbayar</th>
                  <th className="text-right px-4 py-3.5 font-medium text-orange-400">Sisa Hutang</th>
                  <th className="text-center px-4 py-3.5 font-medium">Status</th>
                  <th className="text-center px-4 py-3.5 font-medium">Aksi</th>
                  <th className="text-left px-5 py-3.5 font-medium">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]/60">
                {rows.map((r) => {
                  const statusColors = {
                    LUNAS: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                    SEBAGIAN: "bg-amber-500/10 text-amber-400 border-amber-500/20",
                    BELUM_LUNAS: "bg-rose-500/10 text-rose-400 border-rose-500/20",
                  };

                  const isOverdue = Boolean(
                    r.jatuhTempo && new Date(r.jatuhTempo) < new Date() && r.status !== "LUNAS"
                  );

                  return (
                    <tr
                      key={r.id}
                      className={`transition-colors text-gray-300 ${
                        isOverdue
                          ? "bg-rose-500/5 hover:bg-rose-500/10 border-l-2 border-rose-500"
                          : "hover:bg-[#1a222f]"
                      }`}
                    >
                      <td className="px-5 py-3 whitespace-nowrap text-gray-400">
                        {formatDate(r.tanggal)}
                      </td>
                      <td className="px-4 py-3 font-medium text-white max-w-[200px] truncate">
                        {r.nama}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded bg-[#1e293b] text-gray-300 text-[11px]">
                          {r.kategori}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-400">
                        {r.pihakPemberi || "—"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.jatuhTempo ? (
                          <div>
                            <span
                              className={`flex items-center gap-1.5 ${
                                isOverdue ? "text-rose-400 font-medium" : "text-gray-400"
                              }`}
                            >
                              {isOverdue ? (
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                              ) : (
                                <Clock className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                              )}
                              {formatDate(r.jatuhTempo)}
                            </span>
                            {isOverdue && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                Jatuh Tempo Lewat
                              </span>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium text-gray-200">
                        {r.mataUang.toUpperCase() !== "IDR" ? (
                          <div>
                            <div>{formatForeign(r.nominal, r.mataUang)}</div>
                            <div className="text-[10px] text-gray-500 font-normal">
                              ≈ {formatRp(r.nominalIdr ?? r.nominal)}
                            </div>
                          </div>
                        ) : (
                          formatRp(r.nominal)
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-400">
                        {r.mataUang.toUpperCase() !== "IDR" ? (
                          <div>
                            <div>{formatForeign(r.terbayar, r.mataUang)}</div>
                            <div className="text-[10px] text-emerald-500/70 font-normal">
                              ≈ {formatRp(r.terbayarIdr ?? r.terbayar)}
                            </div>
                          </div>
                        ) : (
                          formatRp(r.terbayar)
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-orange-400">
                        {r.mataUang.toUpperCase() !== "IDR" ? (
                          <div>
                            <div>{formatForeign(r.sisa, r.mataUang)}</div>
                            <div className="text-[10px] text-orange-400/70 font-normal">
                              ≈ {formatRp(r.sisaIdr ?? r.sisa)}
                            </div>
                          </div>
                        ) : (
                          formatRp(r.sisa)
                        )}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                            statusColors[r.status] || "text-gray-400"
                          }`}
                        >
                          {r.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {r.status !== "LUNAS" ? (
                          <button
                            onClick={() => {
                              setSelectedLiabilitas(r);
                              setModalOpen(true);
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-orange-500/15 hover:bg-orange-500/25 text-orange-400 border border-orange-500/30 transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                            title="Catat cicilan atau pelunasan hutang"
                          >
                            <CreditCard className="w-3 h-3" />
                            Bayar
                          </button>
                        ) : (
                          <span className="text-[11px] text-emerald-400 font-medium inline-flex items-center gap-1 opacity-70">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Lunas
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-gray-500 max-w-[220px] truncate">
                        {r.catatan || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination ──────────────────────────────── */}
        {meta && meta.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-[#1e293b] flex items-center justify-between text-xs text-gray-400">
            <div>
              Menampilkan {rows.length} dari {meta.total} transaksi
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setLoading(true);
                  setPage((p) => Math.max(1, p - 1));
                }}
                disabled={page <= 1}
                className="p-1.5 rounded-lg bg-[#0b1016] border border-[#1e293b] hover:border-gray-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span>
                Halaman {page} dari {meta.totalPages}
              </span>
              <button
                onClick={() => {
                  setLoading(true);
                  setPage((p) => Math.min(meta.totalPages, p + 1));
                }}
                disabled={page >= meta.totalPages}
                className="p-1.5 rounded-lg bg-[#0b1016] border border-[#1e293b] hover:border-gray-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Modal Bayar Liabilitas ─────────────────────── */}
      <BayarLiabilitasModal
        key={selectedLiabilitas?.id || "bayar-modal"}
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedLiabilitas(null);
        }}
        liabilitas={selectedLiabilitas}
        onSuccess={() => {
          setModalOpen(false);
          setSelectedLiabilitas(null);
          fetchData();
          setToastMsg("Pembayaran hutang berhasil dicatat!");
          setTimeout(() => setToastMsg(null), 4000);
        }}
      />
    </AppShell>
  );
}

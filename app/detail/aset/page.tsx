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
  Boxes,
  X,
  AlertCircle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Download,
  Pencil,
  History,
  Wallet,
} from "lucide-react";
import EditAsetModal from "@/components/EditAsetModal";
import AsetHistoryModal from "@/components/AsetHistoryModal";
import KasBerjalanView from "@/components/KasBerjalanView";

const YEARS = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i);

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

type StatusFilter = "ALL" | "AKTIF" | "HABIS_MANFAAT" | "BELUM_LENGKAP";

interface AsetRow {
  id: string;
  namaAset: string;
  kode: string | null;
  spesifikasi: string | null;
  lokasi: string | null;
  hargaBeli: number;
  nilaiResidu: number | null;
  umurEkonomisThn: number | null;
  tahunPembelian: string | null;
  keterangan: string | null;
  depresiasiTahunan: number;
  depresiasiBulanan: number;
  bulanTerpakai: number;
  akumulasiDepresiasi: number;
  nilaiBuku: number;
  persenPenyusutan: number;
  status: "BELUM_LENGKAP" | "AKTIF" | "HABIS_MANFAAT" | "BELUM_MULAI";
  isComplete: boolean;
}

interface MetaCounts {
  total: number;
  aktif: number;
  habisManfaat: number;
  belumLengkap: number;
}

interface Meta {
  total: number;
  page: number;
  totalPages: number;
  totalNilaiBuku: number;
  totalHargaBeli: number;
  totalAkumulasiDepresiasi: number;
  counts?: MetaCounts;
}

const STATUS_CONFIG = {
  AKTIF: {
    label: "Aktif Disusutkan",
    color: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
    icon: CheckCircle2,
  },
  HABIS_MANFAAT: {
    label: "Habis Masa Manfaat",
    color: "text-purple-400 bg-purple-400/10 border-purple-400/20",
    icon: Clock,
  },
  BELUM_LENGKAP: {
    label: "Data Belum Lengkap",
    color: "text-amber-400 bg-amber-400/10 border-amber-400/20",
    icon: AlertCircle,
  },
  BELUM_MULAI: {
    label: "Belum Dimulai",
    color: "text-blue-400 bg-blue-400/10 border-blue-400/20",
    icon: HelpCircle,
  },
};

export default function DetailAsetPage() {
  const [activeMainTab, setActiveMainTab] = useState<"ASET_TETAP" | "KAS_BERJALAN">("ASET_TETAP");
  const [year, setYear] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<AsetRow[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);

  // State untuk modal edit dan riwayat
  const [editingAset, setEditingAset] = useState<AsetRow | null>(null);
  const [historyAset, setHistoryAset] = useState<AsetRow | null>(null);
  const [exporting, setExporting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "25" });
      if (year) params.set("year", year);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (search) params.set("q", search);

      const res = await fetch(`/api/detail/aset?${params}`);
      if (res.ok) {
        const d = await res.json();
        setRows(d.data);
        setMeta(d.meta);
      }
    } finally {
      setLoading(false);
    }
  }, [year, statusFilter, page, search]);

  useResetOnChange([year, statusFilter, search], () => setPage(1));

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, [year, statusFilter, page, search, fetchData]);

  const hasFilter = Boolean(year || statusFilter !== "ALL" || search);

  const resetAllFilters = () => {
    setYear("");
    setStatusFilter("ALL");
    setSearch("");
  };

  const handleExportExcel = () => {
    setExporting(true);
    const params = new URLSearchParams();
    if (year) params.set("year", year);
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    window.open(`/api/detail/aset/export?${params.toString()}`, "_blank");
    setTimeout(() => setExporting(false), 2000);
  };

  return (
    <AppShell
      title={
        activeMainTab === "ASET_TETAP"
          ? "Total Aset bersih dan Penyusutan"
          : "Kas Berjalan (Aset Lancar)"
      }
      description={
        activeMainTab === "ASET_TETAP"
          ? "Daftar inventaris aset tetap, total nilai aset bersih terdepresiasi garis lurus, dan akumulasi penyusutan"
          : "Rincian transaksi kas masuk, kas keluar operasional, mutasi internal, dan saldo kas berjalan"
      }
    >
      {/* ── Main Tab Switcher (Aset Tetap vs Kas Berjalan) ── */}
      <div className="flex items-center gap-2 border-b border-[#1e293b] mb-6">
        <button
          onClick={() => setActiveMainTab("ASET_TETAP")}
          className={`flex items-center gap-2 pb-3.5 px-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeMainTab === "ASET_TETAP"
              ? "border-blue-500 text-blue-400"
              : "border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-700"
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>Inventaris Aset Tetap</span>
          {meta && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#1a222f] text-gray-300 font-normal">
              {meta.total}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveMainTab("KAS_BERJALAN")}
          className={`flex items-center gap-2 pb-3.5 px-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
            activeMainTab === "KAS_BERJALAN"
              ? "border-emerald-500 text-emerald-400"
              : "border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-700"
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>Kas Berjalan (Aset Lancar)</span>
        </button>
      </div>

      {activeMainTab === "KAS_BERJALAN" ? (
        <KasBerjalanView />
      ) : (
        <>
          {/* ── Navigasi Kembali & Filter Bar ──────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <Link
          href="/"
          className="flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors text-sm"
        >
          <ChevronLeft className="w-4 h-4" /> Kembali ke Dashboard
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          {/* Dropdown Filter Tahun */}
          <div className="relative">
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="appearance-none bg-[#111823] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">Semua Tahun Pembelian</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* SearchBar Component */}
          <SearchBar
            suggestUrl="/api/detail/aset"
            extraParams={year ? { year } : {}}
            placeholder="Cari nama aset..."
            value={search}
            onChange={setSearch}
            accentColor="blue"
          />

          {/* Tombol Ekspor Excel */}
          <button
            onClick={handleExportExcel}
            disabled={exporting}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg transition-colors shadow-xs disabled:opacity-50"
            title="Unduh seluruh data aset dan jadwal depresiasi ke file Excel (.xlsx)"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Ekspor Excel</span>
          </button>

          {hasFilter && (
            <button
              onClick={resetAllFilters}
              className="flex items-center gap-1.5 px-3 py-2 text-xs text-blue-400 hover:text-white border border-blue-400/30 hover:bg-blue-400/10 rounded-lg transition-colors"
            >
              <X className="w-3 h-3" /> Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* ── Status Tab Filter Pills ────────────────────────── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 mb-6">
        {[
          { key: "ALL", label: "Semua Aset", count: meta?.counts?.total },
          { key: "AKTIF", label: "Aktif Disusutkan", count: meta?.counts?.aktif },
          { key: "HABIS_MANFAAT", label: "Habis Masa Manfaat", count: meta?.counts?.habisManfaat },
          { key: "BELUM_LENGKAP", label: "Data Belum Lengkap", count: meta?.counts?.belumLengkap },
        ].map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key as StatusFilter)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                  : "bg-[#111823] text-gray-400 hover:text-white border border-[#1e293b]"
              }`}
            >
              <span>{tab.label}</span>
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

      {/* ── Summary Cards ──────────────────────────────────── */}
      {meta && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">Total Aset Tercatat</p>
            <p className="text-lg font-bold text-gray-200">{meta.total} item</p>
            <p className="text-[11px] text-gray-500 mt-1">
              {meta.counts?.belumLengkap ?? 0} aset perlu dilengkapi datanya
            </p>
          </div>

          <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">Total Harga Perolehan</p>
            <p className="text-lg font-bold text-gray-200">{formatRp(meta.totalHargaBeli)}</p>
            <p className="text-[11px] text-gray-500 mt-1">Harga beli saat awal pengadaan</p>
          </div>

          <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">Akumulasi Penyusutan</p>
            <p className="text-lg font-bold text-orange-400">
              {formatRp(meta.totalAkumulasiDepresiasi)}
            </p>
            <p className="text-[11px] text-gray-500 mt-1">Total beban susut sejak dibeli</p>
          </div>

          <div className="bg-[#111823] border border-blue-500/20 bg-blue-500/5 rounded-xl p-4">
            <p className="text-xs text-blue-300 mb-1">Total Nilai Buku Saat Ini</p>
            <p className="text-lg font-bold text-blue-400">{formatRp(meta.totalNilaiBuku)}</p>
            <p className="text-[11px] text-gray-500 mt-1">Posisi aktiva tetap di neraca</p>
          </div>
        </div>
      )}

      {/* ── Tabel Aset Tetap ───────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Boxes className="w-4 h-4 text-blue-400" />
            <p className="text-sm font-semibold text-white">
              Inventaris Aset Tetap
              {year && <span className="text-blue-400 ml-1.5 font-normal">· Tahun {year}</span>}
              {statusFilter !== "ALL" && (
                <span className="text-gray-400 ml-1.5 font-normal">· {statusFilter}</span>
              )}
            </p>
          </div>
          {meta && <span className="text-xs text-gray-500">{meta.total} aset terdaftar</span>}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 gap-2 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat data depresiasi...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-600">
            <Boxes className="w-10 h-10 mb-3" />
            <p className="text-sm">Tidak ada aset yang cocok dengan filter ini.</p>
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
                    Nama Aset & Spesifikasi
                  </th>
                  <th className="text-left px-3 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Kode & Lokasi
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Harga Beli
                  </th>
                  <th className="text-center px-3 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Tgl Beli & Umur
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Beban/Bln
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Akum. Susut
                  </th>
                  <th className="text-right px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Nilai Buku
                  </th>
                  <th className="text-left px-4 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Status & Progres Susut
                  </th>
                  <th className="text-center px-3 py-3 text-gray-400 font-medium whitespace-nowrap">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const cfg = STATUS_CONFIG[r.status] ?? STATUS_CONFIG.BELUM_LENGKAP;
                  const Icon = cfg.icon;

                  return (
                    <tr
                      key={r.id}
                      className="border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors"
                    >
                      {/* Nama Aset */}
                      <td className="px-4 py-3 max-w-[220px]">
                        <p className="text-gray-200 font-medium leading-snug">{r.namaAset}</p>
                        {r.spesifikasi && (
                          <p className="text-gray-500 text-[10px] mt-0.5 truncate" title={r.spesifikasi}>
                            {r.spesifikasi}
                          </p>
                        )}
                        {r.keterangan && (
                          <p className="text-amber-500/80 text-[10px] mt-0.5 italic">
                            Catatan: {r.keterangan}
                          </p>
                        )}
                      </td>

                      {/* Kode & Lokasi */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="font-mono text-gray-300 font-medium">
                          {r.kode || "—"}
                        </span>
                        <p className="text-[10px] text-gray-500 mt-0.5">{r.lokasi || "—"}</p>
                      </td>

                      {/* Harga Beli */}
                      <td className="px-4 py-3 text-right text-gray-300 font-medium whitespace-nowrap">
                        {formatRp(r.hargaBeli)}
                      </td>

                      {/* Tanggal Beli & Umur */}
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {r.tahunPembelian ? (
                          <>
                            <p className="text-gray-300">{formatDate(r.tahunPembelian)}</p>
                            <p className="text-[10px] text-gray-500 mt-0.5">
                              {r.umurEkonomisThn} thn ({r.bulanTerpakai} bln)
                            </p>
                          </>
                        ) : (
                          <span className="text-amber-400/80 text-[11px]">—</span>
                        )}
                      </td>

                      {/* Depresiasi per Bulan */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {r.isComplete ? (
                          <>
                            <span className="text-gray-300">{formatRp(r.depresiasiBulanan)}</span>
                            {r.nilaiResidu !== null && (
                              <p className="text-[10px] text-gray-500 mt-0.5">
                                Residu: {formatRp(r.nilaiResidu)}
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </td>

                      {/* Akumulasi Depresiasi */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {r.isComplete ? (
                          <span className="text-orange-400 font-medium">
                            {formatRp(r.akumulasiDepresiasi)}
                          </span>
                        ) : (
                          <span className="text-gray-600">—</span>
                        )}
                      </td>

                      {/* Nilai Buku */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="text-blue-400 font-bold">{formatRp(r.nilaiBuku)}</span>
                      </td>

                      {/* Status & Progress Bar */}
                      <td className="px-4 py-3 min-w-[170px]">
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${cfg.color}`}
                          >
                            <Icon className="w-3 h-3" />
                            {cfg.label}
                          </span>
                        </div>

                        {r.isComplete ? (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-[#1e293b] rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  r.status === "HABIS_MANFAAT"
                                    ? "bg-purple-500"
                                    : "bg-emerald-500"
                                }`}
                                style={{ width: `${r.persenPenyusutan}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-medium text-gray-400 min-w-[28px] text-right">
                              {r.persenPenyusutan}%
                            </span>
                          </div>
                        ) : (
                          <p className="text-[10px] text-amber-500/70">
                            Penyusutan belum dihitung
                          </p>
                        )}
                      </td>

                      {/* Aksi: Edit & Riwayat */}
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {r.status === "BELUM_LENGKAP" ? (
                            <button
                              onClick={() => setEditingAset(r)}
                              className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-300 bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 rounded-lg transition-colors shadow-xs"
                              title="Lengkapi Tanggal, Umur, dan Residu"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Lengkapi</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => setEditingAset(r)}
                              className="p-1.5 text-gray-400 hover:text-white hover:bg-[#1e293b] rounded-lg transition-colors border border-transparent hover:border-[#2e3b4e]"
                              title="Edit Data Aset"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => setHistoryAset(r)}
                            className="p-1.5 text-gray-400 hover:text-blue-400 hover:bg-[#1e293b] rounded-lg transition-colors border border-transparent hover:border-[#2e3b4e]"
                            title="Lihat Riwayat Perubahan"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination ─────────────────────────────────────── */}
        {meta && meta.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-[#1e293b] flex items-center justify-between">
            <p className="text-xs text-gray-500">
              Halaman {meta.page} dari {meta.totalPages} ({meta.total} aset)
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
                      p === page
                        ? "bg-blue-600 text-white"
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
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
        </>
      )}

      {/* ── Modal Edit / Lengkapi Data Aset ─────────────────── */}
      <EditAsetModal
        isOpen={Boolean(editingAset)}
        onClose={() => setEditingAset(null)}
        aset={editingAset}
        onSuccess={() => {
          fetchData();
        }}
      />

      {/* ── Modal Riwayat Perubahan Data Aset ───────────────── */}
      <AsetHistoryModal
        isOpen={Boolean(historyAset)}
        onClose={() => setHistoryAset(null)}
        aset={historyAset}
      />
    </AppShell>
  );
}

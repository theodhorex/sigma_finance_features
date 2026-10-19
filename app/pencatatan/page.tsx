"use client";

import SaldoAwalPanel from "@/components/SaldoAwalPanel";
import AppShell from "@/components/AppShell";
import { useState, useRef, useCallback, useEffect } from "react";
import {
  UploadCloud,
  TrendingUp,
  TrendingDown,
  Boxes,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
  X,
  ArrowLeftRight,
  Landmark,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────

type UploadType = "PEMASUKAN" | "PENGELUARAN" | "ASET" | "PINDAH_AKUN" | "LIABILITAS";
type UploadState = "IDLE" | "UPLOADING" | "SUCCESS" | "ERROR";

interface BatchRecord {
  id: string;
  filename: string;
  type: UploadType;
  status: string;
  totalRows: number;
  createdAt: string;
  counts: {
    pemasukan: number;
    pengeluaran: number;
    aset: number;
    pindahAkun?: number;
    liabilitas?: number;
  };
}

interface UploadCardState {
  file: File | null;
  state: UploadState;
  message: string;
  rows: number;
}

// ─── Helpers ─────────────────────────────────────────────

const CARD_CONFIG = {
  PEMASUKAN: {
    label: "Pemasukan",
    desc: "Kolom: Tanggal, Keterangan, Lini Bisnis, Akun Tujuan, Total, Diterima, Sisa...",
    icon: TrendingUp,
    color: "text-emerald-400",
    border: "border-emerald-500",
    bg: "bg-emerald-500/10",
    activeBorder: "border-emerald-400/40",
  },
  PENGELUARAN: {
    label: "Pengeluaran",
    desc: "Kolom: Tanggal, Nama, Kategori, Sumber Akun, Nominal, Catatan...",
    icon: TrendingDown,
    color: "text-rose-400",
    border: "border-rose-500",
    bg: "bg-rose-500/10",
    activeBorder: "border-rose-400/40",
  },
  ASET: {
    label: "Aset (Acuan Saldo Awal)",
    desc: "Dasar besaran awal aset tetap: Nama Aset, Kode, Harga Beli, Umur Ekonomis, Nilai Residu...",
    icon: Boxes,
    color: "text-blue-400",
    border: "border-blue-500",
    bg: "bg-blue-500/10",
    activeBorder: "border-blue-400/40",
  },
  PINDAH_AKUN: {
    label: "Transfer (Pindah Akun)",
    desc: "Kolom: Tanggal, Dari Akun, Ke Akun, Nominal, Catatan...",
    icon: ArrowLeftRight,
    color: "text-amber-400",
    border: "border-amber-500",
    bg: "bg-amber-500/10",
    activeBorder: "border-amber-400/40",
  },
  LIABILITAS: {
    label: "Liabilitas (Acuan Saldo Awal)",
    desc: "Dasar besaran awal liabilitas: Tanggal, Nama, Kategori, Kreditor, Nominal, Terbayar, Sisa...",
    icon: Landmark,
    color: "text-orange-400",
    border: "border-orange-500",
    bg: "bg-orange-500/10",
    activeBorder: "border-orange-400/40",
  },
};

const STATUS_COLOR: Record<string, string> = {
  PROCESSED: "text-emerald-400 bg-emerald-400/10",
  PENDING: "text-yellow-400 bg-yellow-400/10",
  FAILED: "text-rose-400 bg-rose-400/10",
};

// ─── Upload Card Component ────────────────────────────────

function UploadCard({
  type,
  cardState,
  onFileChange,
  onUpload,
  onClear,
}: {
  type: UploadType;
  cardState: UploadCardState;
  onFileChange: (type: UploadType, file: File | null) => void;
  onUpload: (type: UploadType) => void;
  onClear: (type: UploadType) => void;
}) {
  const cfg = CARD_CONFIG[type];
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const f = e.dataTransfer.files[0];
      if (f) onFileChange(type, f);
    },
    [type, onFileChange]
  );

  return (
    <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#1e293b] flex items-center gap-3">
        <div className={`w-8 h-8 rounded-lg ${cfg.bg} flex items-center justify-center`}>
          <cfg.icon className={`w-4 h-4 ${cfg.color}`} />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{cfg.label}</p>
          <p className="text-[11px] text-gray-500 mt-0.5 leading-tight">{cfg.desc}</p>
        </div>
      </div>

      {/* Dropzone */}
      <div className="p-4 flex-1">
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => !cardState.file && inputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
            dragging
              ? `${cfg.border} ${cfg.bg}`
              : cardState.file
              ? `${cfg.activeBorder} bg-[#0b1016]`
              : "border-[#1e293b] hover:border-[#2d3b50]"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => onFileChange(type, e.target.files?.[0] ?? null)}
          />

          {cardState.file ? (
            <div className="flex items-center gap-3">
              <FileSpreadsheet className={`w-8 h-8 ${cfg.color} shrink-0`} />
              <div className="text-left min-w-0">
                <p className="text-sm text-white font-medium truncate">
                  {cardState.file.name}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {(cardState.file.size / 1024).toFixed(1)} KB
                </p>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); onClear(type); }}
                className="ml-auto p-1 text-gray-500 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <UploadCloud className="w-8 h-8 text-gray-600 mx-auto mb-2" />
              <p className="text-sm text-gray-400 font-medium">Klik atau seret file</p>
              <p className="text-xs text-gray-600 mt-1">CSV / Excel (.xlsx, .xls)</p>
            </>
          )}
        </div>
      </div>

      {/* Status message */}
      {cardState.state === "SUCCESS" && (
        <div className="mx-4 mb-3 px-3 py-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center gap-2 text-emerald-400 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {cardState.message}
        </div>
      )}
      {cardState.state === "ERROR" && (
        <div className="mx-4 mb-3 px-3 py-2.5 bg-rose-500/10 border border-rose-500/20 rounded-lg flex items-center gap-2 text-rose-400 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {cardState.message}
        </div>
      )}

      {/* Upload button */}
      <div className="px-4 pb-4">
        <button
          onClick={() => onUpload(type)}
          disabled={!cardState.file || cardState.state === "UPLOADING"}
          className={`w-full py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
            !cardState.file || cardState.state === "UPLOADING"
              ? "bg-[#1a222f] text-gray-600 cursor-not-allowed"
              : `${cfg.bg} ${cfg.color} hover:opacity-90 border ${cfg.activeBorder}`
          }`}
        >
          {cardState.state === "UPLOADING" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Memproses...
            </>
          ) : (
            <>
              <UploadCloud className="w-4 h-4" />
              Upload & Proses
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────

const INITIAL_STATE: UploadCardState = {
  file: null,
  state: "IDLE",
  message: "",
  rows: 0,
};

export default function PencatatanPage() {
  const [cards, setCards] = useState<Record<UploadType, UploadCardState>>({
    PEMASUKAN: { ...INITIAL_STATE },
    PENGELUARAN: { ...INITIAL_STATE },
    ASET: { ...INITIAL_STATE },
    PINDAH_AKUN: { ...INITIAL_STATE },
    LIABILITAS: { ...INITIAL_STATE },
  });

  const [cutoff, setCutoff] = useState(""); // YYYY-MM-DD, kosong = hari ini
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(true);

  const fetchBatches = useCallback(async () => {
    try {
      const res = await fetch("/api/batches");
      if (res.ok) setBatches(await res.json());
    } finally {
      setLoadingBatches(false);
    }
  }, []);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  const handleFileChange = (type: UploadType, file: File | null) => {
    setCards((prev) => ({
      ...prev,
      [type]: { ...INITIAL_STATE, file },
    }));
  };

  const handleClear = (type: UploadType) => {
    setCards((prev) => ({ ...prev, [type]: { ...INITIAL_STATE } }));
  };

  const handleUpload = async (type: UploadType) => {
    const file = cards[type].file;
    if (!file) return;

    setCards((prev) => ({
      ...prev,
      [type]: { ...prev[type], state: "UPLOADING", message: "" },
    }));

    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", type);
    if ((type === "ASET" || type === "LIABILITAS") && cutoff) formData.append("cutoff", cutoff);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();

      if (res.ok) {
        setCards((prev) => ({
          ...prev,
          [type]: {
            file: null,
            state: "SUCCESS",
            message: data.message,
            rows: data.totalRows,
          },
        }));
        fetchBatches(); // refresh history
      } else {
        setCards((prev) => ({
          ...prev,
          [type]: {
            ...prev[type],
            state: "ERROR",
            message: data.error ?? "Terjadi kesalahan.",
          },
        }));
      }
    } catch {
      setCards((prev) => ({
        ...prev,
        [type]: {
          ...prev[type],
          state: "ERROR",
          message: "Tidak dapat terhubung ke server.",
        },
      }));
    }
  };

  return (
    <AppShell
      title="Pencatatan Otomatis"
      description="Unggah dokumen keuangan untuk dikategorikan dan disimpan secara otomatis"
    >
      {/* ── 1. File Upload Utama (Pemasukan, Pengeluaran, Transfer) ── */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              1. File Upload Utama (Transaksi Operasional)
            </h2>
            <p className="text-xs text-gray-400">
              Terdiri dari Pemasukan, Pengeluaran, dan Transfer (Pindah Akun)
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Upload Utama
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(["PEMASUKAN", "PENGELUARAN", "PINDAH_AKUN"] as UploadType[]).map(
            (type) => (
              <UploadCard
                key={type}
                type={type}
                cardState={cards[type]}
                onFileChange={handleFileChange}
                onUpload={handleUpload}
                onClear={handleClear}
              />
            )
          )}
        </div>
      </div>

      {/* ── 2. File Upload Acuan (Aset & Liabilitas — Dasar Besaran Awal) ── */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              2. File Upload Acuan (Dasar Besaran Awal Aset & Liabilitas)
            </h2>
            <p className="text-xs text-gray-400">
              Sebagai dasar berapa besaran awal dari Aset dan Liabilitas yang dimiliki perusahaan
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
            Upload Acuan (Saldo Awal)
          </span>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-gray-400">
          <label htmlFor="cutoff">Tanggal cutoff saldo awal</label>
          <input
            id="cutoff"
            type="date"
            value={cutoff}
            onChange={(e) => setCutoff(e.target.value)}
            className="rounded-md bg-gray-800 border border-gray-700 px-2 py-1 text-gray-200"
          />
          <span>Kosong = hari ini. Upload ulang akan mengganti file acuan dan saldo awal sebelumnya.</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(["ASET", "LIABILITAS"] as UploadType[]).map((type) => (
            <UploadCard
              key={type}
              type={type}
              cardState={cards[type]}
              onFileChange={handleFileChange}
              onUpload={handleUpload}
              onClear={handleClear}
            />
          ))}
        </div>

        <SaldoAwalPanel cutoff={cutoff} />
      </div>

      {/* ── Upload History ────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e293b]">
          <p className="text-sm font-semibold text-white">Riwayat Upload</p>
          <p className="text-xs text-gray-500 mt-0.5">20 file terakhir yang pernah diunggah</p>
        </div>

        {loadingBatches ? (
          <div className="flex items-center justify-center py-12 gap-2 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Memuat riwayat...</span>
          </div>
        ) : batches.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-600">
            <FileSpreadsheet className="w-10 h-10 mb-3" />
            <p className="text-sm font-medium">Belum ada file yang diunggah</p>
            <p className="text-xs mt-1">Upload file di atas untuk memulai</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1e293b]">
                  <th className="text-left px-5 py-3 text-gray-500 font-medium">Nama File</th>
                  {/* Kolom terpisah per tipe */}
                  <th className="text-center px-3 py-3 font-medium">
                    <span className="text-emerald-400">Pemasukan</span>
                  </th>
                  <th className="text-center px-3 py-3 font-medium">
                    <span className="text-rose-400">Pengeluaran</span>
                  </th>
                  <th className="text-center px-3 py-3 font-medium">
                    <span className="text-blue-400">Aset (Acuan)</span>
                  </th>
                  <th className="text-center px-3 py-3 font-medium">
                    <span className="text-amber-400">Transfer</span>
                  </th>
                  <th className="text-center px-3 py-3 font-medium">
                    <span className="text-orange-400">Liabilitas (Acuan)</span>
                  </th>
                  <th className="text-center px-3 py-3 text-gray-500 font-medium">Status</th>
                  <th className="text-right px-5 py-3 text-gray-500 font-medium">Diunggah</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr
                    key={b.id}
                    className="border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors"
                  >
                    <td className="px-5 py-3 max-w-[200px]">
                      <p className="text-gray-200 truncate">{b.filename}</p>
                    </td>

                    {/* Pemasukan count */}
                    <td className="px-3 py-3 text-center">
                      {b.counts.pemasukan > 0 ? (
                        <span className="text-emerald-400 font-medium">
                          {b.counts.pemasukan} baris
                        </span>
                      ) : (
                        <span className="text-gray-700">—</span>
                      )}
                    </td>

                    {/* Pengeluaran count */}
                    <td className="px-3 py-3 text-center">
                      {b.counts.pengeluaran > 0 ? (
                        <span className="text-rose-400 font-medium">
                          {b.counts.pengeluaran} baris
                        </span>
                      ) : (
                        <span className="text-gray-700">—</span>
                      )}
                    </td>

                    {/* Aset count */}
                    <td className="px-3 py-3 text-center">
                      {b.counts.aset > 0 ? (
                        <span className="text-blue-400 font-medium">
                          {b.counts.aset} baris
                        </span>
                      ) : (
                        <span className="text-gray-700">—</span>
                      )}
                    </td>

                    {/* Pindah Akun count */}
                    <td className="px-3 py-3 text-center">
                      {(b.counts.pindahAkun ?? 0) > 0 ? (
                        <span className="text-amber-400 font-medium">
                          {b.counts.pindahAkun} baris
                        </span>
                      ) : (
                        <span className="text-gray-700">—</span>
                      )}
                    </td>

                    {/* Liabilitas count */}
                    <td className="px-3 py-3 text-center">
                      {(b.counts.liabilitas ?? 0) > 0 ? (
                        <span className="text-orange-400 font-medium">
                          {b.counts.liabilitas} baris
                        </span>
                      ) : (
                        <span className="text-gray-700">—</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="px-3 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                          STATUS_COLOR[b.status] ?? "text-gray-400 bg-gray-400/10"
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>

                    {/* Waktu */}
                    <td className="px-5 py-3 text-right text-gray-500 whitespace-nowrap">
                      {new Date(b.createdAt).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}

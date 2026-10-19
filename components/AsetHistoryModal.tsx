"use client";

import { useState, useEffect } from "react";
import { X, Loader2, History, Clock, ArrowRight, FileText } from "lucide-react";
import { AsetRowData } from "./EditAsetModal";

interface HistoryEntry {
  id: string;
  asetId: string;
  action: string;
  changes: Record<string, { from: unknown; to: unknown }>;
  catatan: string | null;
  createdAt: string;
}

interface AsetHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  aset: AsetRowData | null;
}

const FIELD_LABELS: Record<string, string> = {
  namaAset: "Nama Aset",
  kode: "Kode Aset",
  spesifikasi: "Spesifikasi",
  lokasi: "Lokasi",
  hargaBeli: "Harga Beli",
  tahunPembelian: "Tanggal Pembelian",
  umurEkonomisThn: "Umur Ekonomis",
  nilaiResidu: "Nilai Residu",
  keterangan: "Keterangan",
};

function formatValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === "") return "— (kosong)";
  if (key === "hargaBeli" || key === "nilaiResidu") {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(Number(val));
  }
  if (key === "umurEkonomisThn") {
    return `${val} Tahun`;
  }
  if (key === "tahunPembelian") {
    return new Date(String(val)).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  return String(val);
}

function formatTimestamp(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AsetHistoryModal({
  isOpen,
  onClose,
  aset,
}: AsetHistoryModalProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  useEffect(() => {
    if (aset && isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(true);
      fetch(`/api/detail/aset/history?id=${aset.id}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setHistory(data.data);
          }
        })
        .finally(() => setLoading(false));
    }
  }, [aset, isOpen]);

  if (!isOpen || !aset) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#111823] border border-[#1e293b] rounded-2xl w-full max-w-xl my-8 overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1e293b] bg-[#0c121c]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Riwayat Perubahan Data
              </h3>
              <p className="text-xs text-gray-400 truncate max-w-sm">
                {aset.namaAset} {aset.kode ? `(${aset.kode})` : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-[#1a222f] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-500 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-xs">Memuat jejak riwayat...</span>
            </div>
          ) : history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-500 text-center">
              <Clock className="w-8 h-8 mb-2 opacity-50" />
              <p className="text-xs font-medium text-gray-400">
                Belum ada riwayat perubahan
              </p>
              <p className="text-[11px] text-gray-600 mt-1 max-w-xs">
                Data ini masih murni sesuai dengan berkas spreadsheet awal yang diunggah.
              </p>
            </div>
          ) : (
            <div className="relative border-l-2 border-[#1e293b] ml-3 pl-5 space-y-6">
              {history.map((entry) => (
                <div key={entry.id} className="relative group">
                  {/* Indicator Dot */}
                  <div className="absolute -left-[27px] top-1 w-3 h-3 rounded-full bg-blue-500 border-2 border-[#111823]" />

                  {/* Header Item */}
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-gray-200">
                      Perubahan Data
                    </span>
                    <span className="text-[11px] text-gray-500">
                      {formatTimestamp(entry.createdAt)}
                    </span>
                  </div>

                  {/* Catatan / Alasan jika ada */}
                  {entry.catatan && (
                    <div className="flex items-start gap-1.5 p-2 bg-[#1a222f]/60 rounded-lg text-xs text-amber-300/90 mb-3 border border-[#2e3b4e]/50">
                      <FileText className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                      <span>{entry.catatan}</span>
                    </div>
                  )}

                  {/* Rincian Field yang Diubah */}
                  <div className="space-y-2 bg-[#0c121c] p-3 rounded-xl border border-[#1e293b]">
                    {Object.entries(entry.changes).map(([key, change]) => (
                      <div
                        key={key}
                        className="text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-1.5 border-b border-[#1e293b]/50 last:border-0 last:pb-0"
                      >
                        <span className="text-gray-400 font-medium">
                          {FIELD_LABELS[key] || key}:
                        </span>
                        <div className="flex items-center gap-1.5 font-mono">
                          <span className="text-red-400/80 bg-red-400/10 px-1.5 py-0.5 rounded">
                            {formatValue(key, change.from)}
                          </span>
                          <ArrowRight className="w-3 h-3 text-gray-500" />
                          <span className="text-emerald-400 bg-emerald-400/10 px-1.5 py-0.5 rounded font-medium">
                            {formatValue(key, change.to)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#1e293b] bg-[#0c121c] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-gray-300 hover:text-white bg-[#1a222f] hover:bg-[#253245] rounded-lg transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import {
  X,
  CreditCard,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  FileText,
  DollarSign,
} from "lucide-react";

interface LiabilitasData {
  id: string;
  nama: string;
  kategori: string;
  pihakPemberi: string | null;
  sisa: number;
  mataUang: string;
  nominal: number;
  terbayar: number;
}

interface BayarLiabilitasModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  liabilitas: LiabilitasData | null;
}

function formatRp(v: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(v);
}

function formatCurrency(v: number, currency: string) {
  if (currency.toUpperCase() === "USD") {
    return `$ ${new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(v)}`;
  }
  return formatRp(v);
}

export default function BayarLiabilitasModal({
  isOpen,
  onClose,
  onSuccess,
  liabilitas,
}: BayarLiabilitasModalProps) {
  const [bayarNominal, setBayarNominal] = useState<string>("");
  const [tanggalBayar, setTanggalBayar] = useState<string>("");
  const [catatan, setCatatan] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && liabilitas) {
      setBayarNominal("");
      // Default to today's date YYYY-MM-DD
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      setTanggalBayar(`${y}-${m}-${d}`);
      setCatatan("");
      setErrorMsg(null);
    }
  }, [isOpen, liabilitas]);

  if (!isOpen || !liabilitas) return null;

  const numericBayar = parseFloat(bayarNominal) || 0;
  const sisaSetelahBayar = Math.max(0, liabilitas.sisa - numericBayar);
  const isLunas = numericBayar >= liabilitas.sisa && numericBayar > 0;
  const isValidAmount = numericBayar > 0 && numericBayar <= liabilitas.sisa;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidAmount) {
      setErrorMsg("Nominal pembayaran tidak valid atau melebihi sisa hutang.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/detail/liabilitas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: liabilitas.id,
          bayarNominal: numericBayar,
          tanggalBayar,
          catatan: catatan.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mencatat pembayaran");
      }

      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan data.");
    } finally {
      setLoading(false);
    }
  };

  const setPercentAmount = (ratio: number) => {
    const calculated = Math.round(liabilitas.sisa * ratio);
    setBayarNominal(String(calculated));
    setErrorMsg(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-[#111823] border border-[#1e293b] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1e293b] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
              <CreditCard className="w-4 h-4 text-orange-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Catat Pembayaran Hutang</h3>
              <p className="text-[11px] text-gray-400">Mutasi angsuran atau pelunasan kewajiban</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-[#1a222f] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Info Kewajiban */}
          <div className="bg-[#0b1016] border border-[#1e293b] rounded-xl p-4 space-y-2">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-semibold text-white">{liabilitas.nama}</p>
                <p className="text-[11px] text-gray-400">
                  {liabilitas.kategori} {liabilitas.pihakPemberi ? `• ${liabilitas.pihakPemberi}` : ""}
                </p>
              </div>
              <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#1e293b] text-gray-300">
                {liabilitas.mataUang}
              </span>
            </div>

            <div className="pt-2 border-t border-[#1e293b]/60 flex justify-between items-center text-xs">
              <span className="text-gray-400">Sisa Hutang Saat Ini:</span>
              <span className="font-mono font-bold text-orange-400">
                {formatCurrency(liabilitas.sisa, liabilitas.mataUang)}
              </span>
            </div>
          </div>

          {/* Input Nominal Pembayaran */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-gray-300 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-orange-400" />
                Nominal Pembayaran ({liabilitas.mataUang})
              </label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPercentAmount(0.5)}
                  className="px-2 py-0.5 rounded bg-[#1a222f] hover:bg-[#253243] text-[10px] text-gray-300 border border-[#1e293b] transition-colors"
                >
                  50%
                </button>
                <button
                  type="button"
                  onClick={() => setPercentAmount(1.0)}
                  className="px-2 py-0.5 rounded bg-orange-500/20 hover:bg-orange-500/30 text-[10px] text-orange-300 border border-orange-500/30 transition-colors font-medium"
                >
                  Bayar Penuh (100%)
                </button>
              </div>
            </div>
            <input
              type="number"
              step="any"
              min="0"
              max={liabilitas.sisa}
              placeholder={`Masukkan nominal ${liabilitas.mataUang}...`}
              value={bayarNominal}
              onChange={(e) => {
                setBayarNominal(e.target.value);
                setErrorMsg(null);
              }}
              required
              className="w-full bg-[#0b1016] border border-[#1e293b] rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-orange-500 font-mono"
            />
          </div>

          {/* Input Tanggal Pembayaran */}
          <div>
            <label className="text-xs font-medium text-gray-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-orange-400" />
              Tanggal Transaksi Pembayaran
            </label>
            <input
              type="date"
              value={tanggalBayar}
              onChange={(e) => setTanggalBayar(e.target.value)}
              required
              className="w-full bg-[#0b1016] border border-[#1e293b] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Input Catatan */}
          <div>
            <label className="text-xs font-medium text-gray-300 mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-gray-400" />
              Catatan / Bukti Transfer (Opsional)
            </label>
            <input
              type="text"
              placeholder="Contoh: Transfer BCA cicilan ke-2, ref 9812..."
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="w-full bg-[#0b1016] border border-[#1e293b] rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Live Simulation Preview */}
          {numericBayar > 0 && (
            <div className="bg-[#1a222f]/60 border border-[#1e293b] rounded-xl p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between items-center text-gray-400">
                <span>Sisa setelah pembayaran:</span>
                <span className="font-mono font-bold text-white">
                  {formatCurrency(sisaSetelahBayar, liabilitas.mataUang)}
                </span>
              </div>
              <div className="flex justify-between items-center text-gray-400">
                <span>Status baru:</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                    isLunas
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                  }`}
                >
                  {isLunas ? "LUNAS" : "SEBAGIAN"}
                </span>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#1e293b]">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-medium text-gray-400 hover:text-white rounded-lg hover:bg-[#1a222f] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || !isValidAmount}
              className="px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Simpan Pembayaran
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

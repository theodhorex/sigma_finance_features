"use client";

import { useState, useEffect } from "react";
import { X, Loader2, Sparkles, AlertCircle, CheckCircle2, Calculator } from "lucide-react";

export interface AsetRowData {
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
}

interface EditAsetModalProps {
  isOpen: boolean;
  onClose: () => void;
  aset: AsetRowData | null;
  onSuccess: () => void;
}

function formatRp(v: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(v);
}

export default function EditAsetModal({
  isOpen,
  onClose,
  aset,
  onSuccess,
}: EditAsetModalProps) {
  const [namaAset, setNamaAset] = useState("");
  const [kode, setKode] = useState("");
  const [spesifikasi, setSpesifikasi] = useState("");
  const [lokasi, setLokasi] = useState("");
  const [hargaBeli, setHargaBeli] = useState<number>(0);
  const [tahunPembelian, setTahunPembelian] = useState("");
  const [umurEkonomisThn, setUmurEkonomisThn] = useState<string>("");
  const [nilaiResidu, setNilaiResidu] = useState<string>("");
  const [keterangan, setKeterangan] = useState("");
  const [catatanEdit, setCatatanEdit] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (aset && isOpen) {
      setNamaAset(aset.namaAset || "");
      setKode(aset.kode || "");
      setSpesifikasi(aset.spesifikasi || "");
      setLokasi(aset.lokasi || "");
      setHargaBeli(aset.hargaBeli || 0);

      if (aset.tahunPembelian) {
        const d = new Date(aset.tahunPembelian);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const dt = String(d.getDate()).padStart(2, "0");
        setTahunPembelian(`${y}-${m}-${dt}`);
      } else {
        setTahunPembelian("");
      }

      setUmurEkonomisThn(
        aset.umurEkonomisThn !== null && aset.umurEkonomisThn !== undefined
          ? String(aset.umurEkonomisThn)
          : ""
      );
      setNilaiResidu(
        aset.nilaiResidu !== null && aset.nilaiResidu !== undefined
          ? String(aset.nilaiResidu)
          : ""
      );
      setKeterangan(aset.keterangan || "");
      setCatatanEdit("");
      setError(null);
    }
  }, [aset, isOpen]);

  if (!isOpen || !aset) return null;

  // Shortcut hitung 10%
  const handleAutoResidu10 = () => {
    const val = Math.round(Number(hargaBeli || 0) * 0.1);
    setNilaiResidu(String(val));
  };

  // Hitung simulasi preview jika data depresiasi lengkap
  const numUmur = umurEkonomisThn ? Number(umurEkonomisThn) : null;
  const numResidu = nilaiResidu !== "" ? Number(nilaiResidu) : null;
  const canSimulate = Boolean(tahunPembelian && numUmur && numUmur > 0 && numResidu !== null);

  let simulasiBulanan = 0;
  let simulasiAkumulasi = 0;
  let simulasiNilaiBuku = hargaBeli;
  let bulanTerpakai = 0;

  if (canSimulate && numUmur && numResidu !== null) {
    const dasar = Math.max(0, hargaBeli - numResidu);
    const totalBulan = numUmur * 12;
    simulasiBulanan = Math.round(dasar / totalBulan);

    const tglBeli = new Date(tahunPembelian);
    const now = new Date();
    const selisihBulan =
      (now.getFullYear() - tglBeli.getFullYear()) * 12 +
      (now.getMonth() - tglBeli.getMonth()) +
      1; // bulan pembelian dihitung penuh
    bulanTerpakai = Math.max(0, selisihBulan);
    const bulanDisusutkan = Math.min(bulanTerpakai, totalBulan);
    simulasiAkumulasi = Math.min(dasar, simulasiBulanan * bulanDisusutkan);
    simulasiNilaiBuku = Math.max(numResidu, hargaBeli - simulasiAkumulasi);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/detail/aset", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: aset.id,
          namaAset,
          kode: kode || null,
          spesifikasi: spesifikasi || null,
          lokasi: lokasi || null,
          hargaBeli: Number(hargaBeli),
          tahunPembelian: tahunPembelian ? new Date(tahunPembelian).toISOString() : null,
          umurEkonomisThn: umurEkonomisThn ? Number(umurEkonomisThn) : null,
          nilaiResidu: nilaiResidu !== "" ? Number(nilaiResidu) : null,
          keterangan: keterangan || null,
          catatanEdit: catatanEdit || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan perubahan");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan sistem");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-[#111823] border border-[#1e293b] rounded-2xl w-full max-w-2xl my-8 overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1e293b] bg-[#0c121c]">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Edit & Lengkapi Data Aset
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              ID: <span className="font-mono text-gray-300">{aset.id.slice(0, 8)}...</span> · {aset.namaAset}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-[#1a222f] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Baris 1: Nama Aset & Kode */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Nama Aset <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={namaAset}
                onChange={(e) => setNamaAset(e.target.value)}
                className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Kode Aset
              </label>
              <input
                type="text"
                placeholder="Contoh: 3DP-01"
                value={kode}
                onChange={(e) => setKode(e.target.value)}
                className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Baris 2: Lokasi & Harga Beli */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Lokasi / Penempatan
              </label>
              <input
                type="text"
                placeholder="Contoh: Lab Ichibot, Mechanical, Gudang"
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Harga Perolehan (Rp) <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                value={hargaBeli}
                onChange={(e) => setHargaBeli(Number(e.target.value))}
                className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
              />
              <p className="text-[10px] text-gray-500 mt-1">{formatRp(hargaBeli)}</p>
            </div>
          </div>

          {/* Bagian Parameter Depresiasi (Highlight Box) */}
          <div className="p-4 bg-[#0a1019] border border-blue-500/20 rounded-xl space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-300 flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-blue-400" />
                Parameter Depresiasi Garis Lurus
              </span>
              <span className="text-[10px] text-gray-400">
                Wajib diisi agar penyusutan terhitung
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Tanggal / Tahun Pembelian */}
              <div>
                <label className="block text-[11px] font-medium text-gray-300 mb-1">
                  Tanggal Pembelian
                </label>
                <input
                  type="date"
                  value={tahunPembelian}
                  onChange={(e) => setTahunPembelian(e.target.value)}
                  className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Umur Ekonomis */}
              <div>
                <label className="block text-[11px] font-medium text-gray-300 mb-1">
                  Umur Ekonomis (Tahun)
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  placeholder="Misal: 4, 5, 8"
                  value={umurEkonomisThn}
                  onChange={(e) => setUmurEkonomisThn(e.target.value)}
                  className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
                <div className="flex gap-1 mt-1">
                  {[4, 5, 8].map((thn) => (
                    <button
                      key={thn}
                      type="button"
                      onClick={() => setUmurEkonomisThn(String(thn))}
                      className="px-1.5 py-0.5 text-[9px] bg-[#1e293b] hover:bg-blue-600/30 text-gray-300 hover:text-blue-300 rounded transition-colors"
                    >
                      {thn} thn
                    </button>
                  ))}
                </div>
              </div>

              {/* Nilai Residu */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium text-gray-300">
                    Nilai Residu (Rp)
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoResidu10}
                    className="text-[10px] text-blue-400 hover:text-blue-300 hover:underline flex items-center gap-0.5"
                    title="Isi otomatis 10% dari Harga Beli"
                  >
                    10% ({formatRp(Math.round(hargaBeli * 0.1))})
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  placeholder="0 jika tanpa residu"
                  value={nilaiResidu}
                  onChange={(e) => setNilaiResidu(e.target.value)}
                  className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
                {nilaiResidu !== "" && (
                  <p className="text-[10px] text-gray-500 mt-1">
                    {formatRp(Number(nilaiResidu))}
                  </p>
                )}
              </div>
            </div>

            {/* Live Preview Perhitungan */}
            {canSimulate ? (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Simulasi Depresiasi Berhasil Dihitung</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                  <div>
                    <span className="text-gray-400 block">Beban/Bulan:</span>
                    <span className="font-semibold text-gray-200">{formatRp(simulasiBulanan)}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Akumulasi ({bulanTerpakai} bln):</span>
                    <span className="font-semibold text-orange-400">{formatRp(simulasiAkumulasi)}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Nilai Buku:</span>
                    <span className="font-semibold text-blue-400">{formatRp(simulasiNilaiBuku)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-amber-400/80 italic">
                * Isi Tanggal Beli, Umur Ekonomis, dan Nilai Residu agar depresiasi aktif dihitung.
              </p>
            )}
          </div>

          {/* Spesifikasi & Keterangan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Spesifikasi Teknis
              </label>
              <textarea
                rows={2}
                placeholder="Spesifikasi atau deskripsi fisik aset..."
                value={spesifikasi}
                onChange={(e) => setSpesifikasi(e.target.value)}
                className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1.5">
                Keterangan Tambahan
              </label>
              <textarea
                rows={2}
                placeholder="Catatan kondisi, penanggung jawab, dll..."
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Catatan Alasan Edit (Audit Trail) */}
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">
              Alasan / Catatan Perubahan (Tercatat di Riwayat History)
            </label>
            <input
              type="text"
              placeholder="Contoh: Melengkapi data umur dan residu berdasarkan faktur pembelian"
              value={catatanEdit}
              onChange={(e) => setCatatanEdit(e.target.value)}
              className="w-full bg-[#1a222f] border border-[#2e3b4e] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1e293b]">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs text-gray-400 hover:text-white hover:bg-[#1a222f] rounded-lg transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg shadow-sm shadow-blue-500/20 disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Perubahan"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import type { AsetRow } from "@/lib/types/aset";
import { formatRupiah } from "@/lib/format";
import { calculateAsetPreview } from "./helpers";
import {
  AlertCircleIcon,
  CalculatorIcon,
  CheckCircleIcon,
  SparklesIcon,
  SpinnerIcon,
  XCloseIcon,
} from "./AsetIcons";

interface EditAsetModalProps {
  isOpen: boolean;
  onClose: () => void;
  aset: AsetRow | null;
  onSuccess: () => void;
}

function formatDateInput(isoOrDate: string | null): string {
  if (!isoOrDate) return "";
  const d = new Date(isoOrDate);
  if (isNaN(d.getTime())) return "";
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dt = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dt}`;
}

function EditAsetModalContent({
  aset,
  onClose,
  onSuccess,
}: {
  aset: AsetRow;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [namaAset, setNamaAset] = useState(aset.namaAset || "");
  const [kode, setKode] = useState(aset.kode || "");
  const [spesifikasi, setSpesifikasi] = useState(aset.spesifikasi || "");
  const [lokasi, setLokasi] = useState(aset.lokasi || "");
  const [hargaBeli, setHargaBeli] = useState<number>(aset.hargaBeli || 0);
  const [tahunPembelian, setTahunPembelian] = useState(() =>
    formatDateInput(aset.tahunPembelian)
  );
  const [umurEkonomisThn, setUmurEkonomisThn] = useState(
    aset.umurEkonomisThn !== null && aset.umurEkonomisThn !== undefined
      ? String(aset.umurEkonomisThn)
      : ""
  );
  const [nilaiResidu, setNilaiResidu] = useState(
    aset.nilaiResidu !== null && aset.nilaiResidu !== undefined
      ? String(aset.nilaiResidu)
      : ""
  );
  const [keterangan, setKeterangan] = useState(aset.keterangan || "");
  const [catatanEdit, setCatatanEdit] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initialInputRef = useRef<HTMLInputElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousActiveElement.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      initialInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown);
      previousActiveElement.current?.focus();
    };
  }, [loading, onClose]);

  const handleAutoResidu10 = () => {
    const val = Math.round(Number(hargaBeli || 0) * 0.1);
    setNilaiResidu(String(val));
  };

  const numUmur = umurEkonomisThn ? Number(umurEkonomisThn) : null;
  const numResidu = nilaiResidu !== "" ? Number(nilaiResidu) : null;
  const preview = calculateAsetPreview({
    hargaBeli: Number(hargaBeli),
    nilaiResidu: numResidu,
    umurEkonomisThn: numUmur,
    tahunPembelian: tahunPembelian ? `${tahunPembelian}T00:00:00Z` : null,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaAset.trim()) {
      setError("Nama aset wajib diisi.");
      return;
    }
    if (hargaBeli < 0) {
      setError("Harga perolehan tidak boleh negatif.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/aset/${aset.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          namaAset: namaAset.trim(),
          kode: kode.trim() || null,
          spesifikasi: spesifikasi.trim() || null,
          lokasi: lokasi.trim() || null,
          hargaBeli: Number(hargaBeli),
          tahunPembelian: tahunPembelian ? new Date(tahunPembelian).toISOString() : null,
          umurEkonomisThn: umurEkonomisThn ? Number(umurEkonomisThn) : null,
          nilaiResidu: nilaiResidu !== "" ? Number(nilaiResidu) : null,
          keterangan: keterangan.trim() || null,
          catatanEdit: catatanEdit.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan perubahan aset.");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan pada sistem.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-aset-title"
        className="card w-full max-w-2xl my-8 overflow-hidden shadow-2xl bg-surface border border-line"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-surface-2/40">
          <div>
            <h3 id="edit-aset-title" className="text-base font-semibold text-fg flex items-center gap-2">
              <SparklesIcon className="size-4 text-warn" />
              Ubah &amp; Lengkapi Data Aset
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Kode: <span className="font-mono text-fg font-medium">{aset.kode || "—"}</span> · {aset.namaAset}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Tutup modal"
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg transition-colors"
          >
            <XCloseIcon className="size-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {error && (
            <div role="alert" className="flex items-center gap-2 p-3 bg-bad/15 border border-bad/30 rounded-[var(--radius-ctl)] text-bad text-xs">
              <AlertCircleIcon className="size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Baris 1: Nama Aset & Kode */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="edit-nama-aset" className="block text-xs font-medium text-fg mb-1.5">
                Nama Aset <span className="text-bad">*</span>
              </label>
              <input
                id="edit-nama-aset"
                ref={initialInputRef}
                type="text"
                required
                value={namaAset}
                onChange={(e) => setNamaAset(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="edit-kode-aset" className="block text-xs font-medium text-fg mb-1.5">
                Kode Aset
              </label>
              <input
                id="edit-kode-aset"
                type="text"
                placeholder="Misal: 3DP-01"
                value={kode}
                onChange={(e) => setKode(e.target.value)}
                className="field font-mono"
              />
            </div>
          </div>

          {/* Baris 2: Lokasi & Harga Beli */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-lokasi-aset" className="block text-xs font-medium text-fg mb-1.5">
                Lokasi / Penempatan
              </label>
              <input
                id="edit-lokasi-aset"
                type="text"
                placeholder="Misal: Lab Ichibot, Gudang"
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="edit-harga-beli" className="block text-xs font-medium text-fg mb-1.5">
                Harga Perolehan (Rp) <span className="text-bad">*</span>
              </label>
              <input
                id="edit-harga-beli"
                type="number"
                required
                min="0"
                value={hargaBeli}
                onChange={(e) => setHargaBeli(Math.max(0, Number(e.target.value)))}
                className="field font-mono"
              />
              <p className="text-[11px] text-muted mt-1">{formatRupiah(hargaBeli)}</p>
            </div>
          </div>

          {/* Parameter Depresiasi */}
          <div className="p-4 bg-surface-2/60 border border-info/25 rounded-[var(--radius-card)] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-info flex items-center gap-1.5">
                <CalculatorIcon className="size-3.5" />
                Parameter Depresiasi Garis Lurus
              </span>
              <span className="text-[10px] text-muted">
                Wajib diisi agar penyusutan terhitung
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="edit-tgl-beli" className="block text-[11px] font-medium text-fg mb-1">
                  Tanggal Pembelian
                </label>
                <input
                  id="edit-tgl-beli"
                  type="date"
                  value={tahunPembelian}
                  onChange={(e) => setTahunPembelian(e.target.value)}
                  className="field text-xs py-1.5"
                />
              </div>

              <div>
                <label htmlFor="edit-umur-ekonomis" className="block text-[11px] font-medium text-fg mb-1">
                  Umur Ekonomis (Tahun)
                </label>
                <input
                  id="edit-umur-ekonomis"
                  type="number"
                  min="1"
                  max="50"
                  placeholder="Misal: 4, 5, 8"
                  value={umurEkonomisThn}
                  onChange={(e) => setUmurEkonomisThn(e.target.value)}
                  className="field text-xs py-1.5"
                />
                <div className="flex gap-1.5 mt-1.5">
                  {[4, 5, 8].map((thn) => (
                    <button
                      key={thn}
                      type="button"
                      onClick={() => setUmurEkonomisThn(String(thn))}
                      className="px-2 py-0.5 text-[10px] bg-surface-2 hover:bg-info/20 text-muted hover:text-info rounded border border-line transition-colors"
                    >
                      {thn} thn
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="edit-nilai-residu" className="text-[11px] font-medium text-fg">
                    Nilai Residu (Rp)
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoResidu10}
                    className="text-[10px] text-info hover:underline"
                    title="Isi otomatis 10% dari Harga Beli"
                  >
                    10% ({formatRupiah(Math.round(hargaBeli * 0.1))})
                  </button>
                </div>
                <input
                  id="edit-nilai-residu"
                  type="number"
                  min="0"
                  placeholder="0 jika tanpa residu"
                  value={nilaiResidu}
                  onChange={(e) => setNilaiResidu(e.target.value)}
                  className="field text-xs py-1.5 font-mono"
                />
                {nilaiResidu !== "" && (
                  <p className="text-[10px] text-muted mt-1">
                    {formatRupiah(Number(nilaiResidu))}
                  </p>
                )}
              </div>
            </div>

            {/* Live Preview Box */}
            {preview.isComplete ? (
              <div className="p-3 bg-ok/10 border border-ok/25 rounded-lg text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-ok font-semibold">
                  <CheckCircleIcon className="size-3.5" />
                  <span>Simulasi Depresiasi Berhasil Dihitung</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                  <div>
                    <span className="text-muted block">Beban / Bulan:</span>
                    <span className="font-medium text-fg">{formatRupiah(preview.depresiasiBulanan)}</span>
                  </div>
                  <div>
                    <span className="text-muted block">Akumulasi ({preview.bulanTerpakai} bln):</span>
                    <span className="font-semibold text-warn">{formatRupiah(preview.akumulasiDepresiasi)}</span>
                  </div>
                  <div>
                    <span className="text-muted block">Nilai Buku:</span>
                    <span className="font-bold text-info">{formatRupiah(preview.nilaiBuku)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-warn italic">
                * Isi Tanggal Pembelian, Umur Ekonomis, dan Nilai Residu agar depresiasi aktif dihitung.
              </p>
            )}
          </div>

          {/* Spesifikasi & Keterangan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-spesifikasi" className="block text-xs font-medium text-fg mb-1.5">
                Spesifikasi Teknis
              </label>
              <textarea
                id="edit-spesifikasi"
                rows={2}
                placeholder="Spesifikasi atau deskripsi fisik aset..."
                value={spesifikasi}
                onChange={(e) => setSpesifikasi(e.target.value)}
                className="field resize-none py-2"
              />
            </div>
            <div>
              <label htmlFor="edit-keterangan" className="block text-xs font-medium text-fg mb-1.5">
                Keterangan Tambahan
              </label>
              <textarea
                id="edit-keterangan"
                rows={2}
                placeholder="Catatan kondisi, penanggung jawab, dll..."
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                className="field resize-none py-2"
              />
            </div>
          </div>

          {/* Catatan Alasan Edit (Audit Trail) */}
          <div>
            <label htmlFor="edit-catatan" className="block text-xs font-medium text-fg mb-1.5">
              Alasan / Catatan Perubahan (Tercatat di Jejak Riwayat)
            </label>
            <input
              id="edit-catatan"
              type="text"
              placeholder="Contoh: Melengkapi umur ekonomis dan residu sesuai faktur"
              value={catatanEdit}
              onChange={(e) => setCatatanEdit(e.target.value)}
              className="field"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="btn btn-ghost text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary text-xs"
            >
              {loading ? (
                <>
                  <SpinnerIcon className="size-3.5" />
                  <span>Menyimpan...</span>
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

export default function EditAsetModal({
  isOpen,
  onClose,
  aset,
  onSuccess,
}: EditAsetModalProps) {
  if (!isOpen || !aset) return null;

  return (
    <EditAsetModalContent
      key={aset.id}
      aset={aset}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

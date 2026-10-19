"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  MinusCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  SlidersHorizontal,
  X,
  FolderTree,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
} from "lucide-react";

export type NeracaPilar = "ASET" | "LIABILITAS" | "EKUITAS";

interface KategoriTujuanItem {
  id: string;
  nama: string;
  kategoriNeraca: NeracaPilar;
  saldoNormal: "DEBIT" | "KREDIT";
  urutan: number;
  isActive: boolean;
  aktif: boolean;
  isSistem: boolean;
}

interface TransaksiRow {
  id: string;
  tanggal: string;
  deskripsi: string | null;
  nominal: number;
  posisi: "DEBIT" | "KREDIT";
  sumber: string;
  jenisEfek: string;
}

interface KategoriDetailData {
  ringkasan: {
    totalDebit: number;
    totalKredit: number;
    saldoNormal: "DEBIT" | "KREDIT";
    saldo: number;
    saldoNeraca: number;
  };
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
  transaksi: TransaksiRow[];
}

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

const YEARS = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

function formatRp(v: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(v);
}

function formatDateSlash(d: string | null) {
  if (!d) return "—";
  const dt = new Date(d);
  const dd = String(dt.getDate()).padStart(2, "0");
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yyyy = dt.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

const PILAR_STYLE: Record<
  NeracaPilar,
  {
    label: string;
    accentText: string;
    accentBg: string;
    accentBorder: string;
    buttonBg: string;
  }
> = {
  ASET: {
    label: "Aset",
    accentText: "text-blue-400",
    accentBg: "bg-blue-500/10",
    accentBorder: "border-blue-500/20",
    buttonBg: "bg-blue-600 hover:bg-blue-700",
  },
  LIABILITAS: {
    label: "Liabilitas",
    accentText: "text-orange-400",
    accentBg: "bg-orange-500/10",
    accentBorder: "border-orange-500/20",
    buttonBg: "bg-orange-600 hover:bg-orange-700",
  },
  EKUITAS: {
    label: "Ekuitas",
    accentText: "text-purple-400",
    accentBg: "bg-purple-500/10",
    accentBorder: "border-purple-500/20",
    buttonBg: "bg-purple-600 hover:bg-purple-700",
  },
};

export default function NeracaPilarView({ pilar }: { pilar: NeracaPilar }) {
  const searchParams = useSearchParams();
  const selectedKategoriParam = searchParams.get("kategori");
  const style = PILAR_STYLE[pilar];

  const [kategoriList, setKategoriList] = useState<KategoriTujuanItem[]>([]);
  const [detailsMap, setDetailsMap] = useState<
    Record<string, KategoriDetailData>
  >({});
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [showInactive, setShowInactive] = useState(false);

  // Filter periode
  const [year, setYear] = useState<string>("");
  const [month, setMonth] = useState<string>("");

  // Modal Tambah Kategori Tujuan
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newNama, setNewNama] = useState("");
  const [newSaldoNormal, setNewSaldoNormal] = useState<"DEBIT" | "KREDIT">(
    pilar === "ASET" ? "DEBIT" : "KREDIT"
  );
  const [newUrutan, setNewUrutan] = useState("10");
  const [savingKategori, setSavingKategori] = useState(false);
  const [kategoriError, setKategoriError] = useState("");
  const [toastMsg, setToastMsg] = useState("");

  // Modal Adjust Transaksi (misal Laba (Rugi) Berjalan diadjust)
  const [adjustModalKat, setAdjustModalKat] =
    useState<KategoriTujuanItem | null>(null);
  const [adjDeskripsi, setAdjDeskripsi] = useState("");
  const [adjNominal, setAdjNominal] = useState("");
  const [adjPosisi, setAdjPosisi] = useState<"DEBIT" | "KREDIT">(
    pilar === "ASET" ? "DEBIT" : "KREDIT"
  );
  const [adjTanggal, setAdjTanggal] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [savingAdjust, setSavingAdjust] = useState(false);
  const [adjustError, setAdjustError] = useState("");

  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const katUrl = `/api/kategori-tujuan?kategoriNeraca=${pilar}${
        showInactive ? "" : "&aktif=true"
      }`;
      const katRes = await fetch(katUrl);
      if (!katRes.ok) return;
      const list: KategoriTujuanItem[] = await katRes.json();
      setKategoriList(list);

      // Buka otomatis kategori pertama atau kategori dari query param
      const initialExpanded: Record<string, boolean> = {};
      list.forEach((k, idx) => {
        if (
          selectedKategoriParam &&
          k.nama.toLowerCase() === selectedKategoriParam.toLowerCase()
        ) {
          initialExpanded[k.id] = true;
        } else if (!selectedKategoriParam && idx === 0) {
          initialExpanded[k.id] = true;
        } else {
          initialExpanded[k.id] = true; // Tampilkan daftar rincian secara terbuka agar langsung terlihat
        }
      });
      setExpandedIds((prev) => ({ ...initialExpanded, ...prev }));

      // Ambil rincian transaksi untuk setiap kategori tujuan di pilar ini
      const detailEntries = await Promise.all(
        list.map(async (k) => {
          const params = new URLSearchParams({
            limit: "50",
            includeReferensi: "true",
          });
          if (year) params.set("year", year);
          if (month !== "") params.set("month", month);

          const res = await fetch(
            `/api/kategori-tujuan/${k.id}/transaksi?${params.toString()}`
          );
          if (res.ok) {
            const d = await res.json();
            return [k.id, d] as const;
          }
          return null;
        })
      );

      const nextMap: Record<string, KategoriDetailData> = {};
      for (const entry of detailEntries) {
        if (entry) {
          nextMap[entry[0]] = entry[1];
        }
      }
      setDetailsMap(nextMap);
    } finally {
      setLoading(false);
    }
  }, [pilar, showInactive, year, month, selectedKategoriParam]);

  // Fetch data dari API — perlu tetap di useEffect (bukan compile-time derivable). Migrasi ke SWR/TanStack Query adalah perbaikan arsitektural yang didokumentasikan Next.js untuk benar-benar menghilangkan warning ini; disuppress untuk sementara.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAll();
  }, [fetchAll]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddKategori = async (e: React.FormEvent) => {
    e.preventDefault();
    setKategoriError("");
    if (!newNama.trim()) {
      setKategoriError("Nama Kategori Tujuan wajib diisi.");
      return;
    }
    setSavingKategori(true);
    try {
      const res = await fetch("/api/kategori-tujuan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: newNama.trim(),
          kategoriNeraca: pilar,
          saldoNormal: newSaldoNormal,
          urutan: parseInt(newUrutan, 10) || 10,
        }),
      });
      if (res.ok) {
        setNewNama("");
        setAddModalOpen(false);
        setToastMsg(`Kategori Tujuan "${newNama.trim()}" berhasil ditambahkan.`);
        setTimeout(() => setToastMsg(""), 4000);
        fetchAll();
        window.dispatchEvent(new CustomEvent("kategori-tujuan-updated"));
      } else {
        const d = await res.json();
        setKategoriError(d.error ?? "Gagal menambah Kategori Tujuan.");
      }
    } finally {
      setSavingKategori(false);
    }
  };

  const handleToggleActiveKategori = async (kat: KategoriTujuanItem) => {
    setTogglingId(kat.id);
    try {
      const res = await fetch(`/api/kategori-tujuan/${kat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: !kat.aktif }),
      });
      if (res.ok) {
        setToastMsg(
          kat.aktif
            ? `Kategori Tujuan "${kat.nama}" telah dikurangi/dinonaktifkan.`
            : `Kategori Tujuan "${kat.nama}" telah diaktifkan kembali.`
        );
        setTimeout(() => setToastMsg(""), 4000);
        fetchAll();
        window.dispatchEvent(new CustomEvent("kategori-tujuan-updated"));
      } else {
        const d = await res.json();
        alert(d.error ?? "Gagal mengubah status kategori.");
      }
    } finally {
      setTogglingId(null);
    }
  };

  const openAdjustModal = (kat: KategoriTujuanItem) => {
    setAdjustModalKat(kat);
    setAdjDeskripsi(
      kat.nama.toLowerCase().includes("laba")
        ? "Penyesuaian Laba (Rugi) Berjalan"
        : `Penyesuaian ${kat.nama}`
    );
    setAdjNominal("");
    setAdjPosisi(kat.saldoNormal);
    setAdjTanggal(new Date().toISOString().slice(0, 10));
    setAdjustError("");
  };

  const handleSaveAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalKat) return;
    setAdjustError("");
    const num = Number(adjNominal.replace(/[^0-9.-]/g, ""));
    if (!num || num <= 0) {
      setAdjustError("Masukkan nominal penyesuaian yang valid (> 0).");
      return;
    }
    setSavingAdjust(true);
    try {
      const res = await fetch(
        `/api/kategori-tujuan/${adjustModalKat.id}/transaksi`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deskripsi: adjDeskripsi.trim(),
            nominal: num,
            posisi: adjPosisi,
            tanggal: adjTanggal,
          }),
        }
      );
      if (res.ok) {
        setAdjustModalKat(null);
        setToastMsg(
          `Penyesuaian pada "${adjustModalKat.nama}" berhasil dicatat.`
        );
        setTimeout(() => setToastMsg(""), 4000);
        fetchAll();
      } else {
        const d = await res.json();
        setAdjustError(d.error ?? "Gagal menyimpan penyesuaian.");
      }
    } finally {
      setSavingAdjust(false);
    }
  };

  const totalSaldoPilar = kategoriList.reduce((sum, k) => {
    const det = detailsMap[k.id];
    return sum + (det?.ringkasan?.saldoNeraca ?? 0);
  }, 0);

  const totalTransaksiPilar = kategoriList.reduce((sum, k) => {
    const det = detailsMap[k.id];
    return sum + (det?.pagination?.total ?? 0);
  }, 0);

  return (
    <div className="space-y-6">
      {/* ── Toast Notifikasi ─────────────────────────────────── */}
      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{toastMsg}</span>
          </div>
          <button
            onClick={() => setToastMsg("")}
            className="text-gray-400 hover:text-white p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── Bar Ringkasan & Kontrol Kategori Tujuan ──────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className={`bg-[#111823] border ${style.accentBorder} rounded-xl p-5`}
        >
          <p className="text-xs text-gray-400">
            Total Saldo Pilar {style.label}
          </p>
          <p className={`text-xl font-bold mt-1 ${style.accentText}`}>
            {formatRp(totalSaldoPilar)}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            Akumulasi seluruh Kategori Tujuan {style.label}
          </p>
        </div>

        <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-5">
          <p className="text-xs text-gray-400">Jumlah Kategori Tujuan</p>
          <p className="text-xl font-bold text-white mt-1">
            {kategoriList.length} Kategori
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            Total {totalTransaksiPilar} rincian transaksi tercatat
          </p>
        </div>

        <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400 font-medium">
              Kelola Kategori Tujuan ({style.label})
            </span>
            <label className="flex items-center gap-1.5 text-[11px] text-gray-400 cursor-pointer">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="rounded border-gray-600"
              />
              Tampilkan Nonaktif
            </label>
          </div>
          <button
            onClick={() => {
              setKategoriError("");
              setNewNama("");
              setNewSaldoNormal(pilar === "ASET" ? "DEBIT" : "KREDIT");
              setAddModalOpen(true);
            }}
            className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer ${style.buttonBg}`}
          >
            <Plus className="w-4 h-4" />
            Tambah Kategori Tujuan ({style.label})
          </button>
        </div>
      </div>

      {/* ── Filter Periode ───────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-gray-300 font-medium">
          <FolderTree className={`w-4 h-4 ${style.accentText}`} />
          <span>
            Daftar Kategori Tujuan & Rincian Transaksi — Pilar {style.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <Calendar className="w-3.5 h-3.5" />
            <span>Filter Periode:</span>
          </div>

          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500"
          >
            <option value="">Semua Bulan (Kumulatif)</option>
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="bg-[#0b1016] border border-[#1e293b] text-gray-300 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-blue-500"
          >
            <option value="">Semua Tahun</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>

          {(year || month !== "") && (
            <button
              onClick={() => {
                setYear("");
                setMonth("");
              }}
              className="text-xs text-blue-400 hover:text-white px-2 py-1 rounded border border-blue-500/30 bg-blue-500/10 cursor-pointer"
            >
              Reset Periode
            </button>
          )}
        </div>
      </div>

      {/* ── Daftar Kategori Tujuan & Rincian Transaksi ───────── */}
      {loading ? (
        <div className="bg-[#111823] border border-[#1e293b] rounded-xl py-16 flex items-center justify-center gap-2 text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">
            Memuat Kategori Tujuan & rincian transaksi...
          </span>
        </div>
      ) : kategoriList.length === 0 ? (
        <div className="bg-[#111823] border border-[#1e293b] rounded-xl py-16 text-center text-gray-500 text-sm">
          Belum ada Kategori Tujuan pada pilar {style.label}.
        </div>
      ) : (
        <div className="space-y-4">
          {kategoriList.map((kat) => {
            const detail = detailsMap[kat.id];
            const isExpanded = Boolean(expandedIds[kat.id]);
            const transaksi = detail?.transaksi ?? [];
            const totalRows = detail?.pagination?.total ?? 0;
            const saldoNeraca = detail?.ringkasan?.saldoNeraca ?? 0;
            const isLabaBerjalan = kat.nama
              .toLowerCase()
              .includes("laba (rugi) berjalan");

            return (
              <div
                key={kat.id}
                id={`kategori-${kat.id}`}
                className={`bg-[#111823] border rounded-xl overflow-hidden transition-all ${
                  !kat.aktif
                    ? "border-[#1e293b]/50 opacity-60"
                    : "border-[#1e293b]"
                }`}
              >
                {/* Header Kategori Tujuan */}
                <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#141d2b]/60 border-b border-[#1e293b]/80">
                  <div
                    onClick={() => toggleExpand(kat.id)}
                    className="flex items-center gap-3 cursor-pointer select-none"
                  >
                    <button
                      type="button"
                      className="p-1 rounded-md bg-[#0b1016] text-gray-400 hover:text-white border border-[#1e293b]"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-white">
                          - {kat.nama}
                          {isLabaBerjalan ? " (diadjust)" : ""}
                        </span>

                        {kat.isSistem ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/10 text-blue-300 border border-blue-500/20">
                            <ShieldCheck className="w-3 h-3" /> Kategori Sistem
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                            Kategori Custom
                          </span>
                        )}

                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#0b1016] text-gray-400 border border-[#1e293b]">
                          Saldo Normal: {kat.saldoNormal}
                        </span>

                        {!kat.aktif && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            Nonaktif
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-gray-400 mt-1">
                        {totalRows} rincian transaksi · Debit:{" "}
                        <span className="text-gray-300 font-mono">
                          {formatRp(detail?.ringkasan?.totalDebit ?? 0)}
                        </span>{" "}
                        · Kredit:{" "}
                        <span className="text-gray-300 font-mono">
                          {formatRp(detail?.ringkasan?.totalKredit ?? 0)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Saldo & Tombol Aksi Kategori */}
                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right">
                      <p className="text-[10px] text-gray-500 uppercase tracking-wider">
                        Saldo Kategori
                      </p>
                      <p
                        className={`text-sm font-bold font-mono ${
                          saldoNeraca >= 0
                            ? style.accentText
                            : "text-rose-400"
                        }`}
                      >
                        {formatRp(saldoNeraca)}
                      </p>
                    </div>

                    {/* Tombol Adjust (Penyesuaian) */}
                    <button
                      type="button"
                      onClick={() => openAdjustModal(kat)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#0b1016] hover:bg-[#1a222f] text-gray-300 hover:text-white border border-[#1e293b] flex items-center gap-1.5 transition-colors cursor-pointer"
                      title={`Adjust / Penyesuaian ${kat.nama}`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                      <span>Adjust</span>
                    </button>

                    {/* Tombol Kurangi / Nonaktifkan Kategori Tujuan (untuk kategori non-sistem) */}
                    {!kat.isSistem && (
                      <button
                        type="button"
                        disabled={togglingId === kat.id}
                        onClick={() => handleToggleActiveKategori(kat)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                          kat.aktif
                            ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/20"
                            : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20"
                        }`}
                        title={
                          kat.aktif
                            ? "Kurangi / Nonaktifkan Kategori Tujuan ini"
                            : "Aktifkan kembali Kategori Tujuan ini"
                        }
                      >
                        {togglingId === kat.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <MinusCircle className="w-3.5 h-3.5" />
                        )}
                        <span>{kat.aktif ? "Kurangi" : "Aktifkan"}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Daftar Rincian Transaksi di dalam Kategori Tujuan */}
                {isExpanded && (
                  <div className="p-4 bg-[#0b1016]/40">
                    {transaksi.length === 0 ? (
                      <p className="text-xs text-gray-500 italic py-2 pl-4">
                        Belum ada rincian transaksi pada kategori{" "}
                        <strong>{kat.nama}</strong> untuk periode ini.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {transaksi.map((t, idx) => {
                          const isTambah = t.posisi === kat.saldoNormal;
                          return (
                            <div
                              key={t.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#111823] border border-[#1e293b]/80 hover:border-[#2c3b52] transition-colors text-xs"
                            >
                              <div className="flex items-start sm:items-center gap-2.5">
                                <span className="font-mono text-gray-500 font-semibold min-w-[24px]">
                                  {idx + 1})
                                </span>
                                <div>
                                  <span className="text-gray-200 font-medium">
                                    {t.deskripsi || "Transaksi"}
                                  </span>
                                  <span className="text-gray-500 mx-2">-</span>
                                  <span
                                    className={`font-mono font-semibold ${
                                      isTambah
                                        ? "text-emerald-400"
                                        : "text-rose-400"
                                    }`}
                                  >
                                    {formatRp(t.nominal)}
                                  </span>
                                  <span className="text-gray-500 mx-2">-</span>
                                  <span className="font-mono text-gray-400">
                                    {formatDateSlash(t.tanggal)}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-center">
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#0b1016] text-gray-400 border border-[#1e293b]">
                                  {t.sumber}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-semibold ${
                                    isTambah
                                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                      : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                  }`}
                                >
                                  {isTambah ? (
                                    <ArrowUpRight className="w-3 h-3" />
                                  ) : (
                                    <ArrowDownRight className="w-3 h-3" />
                                  )}
                                  {t.posisi}
                                </span>
                              </div>
                            </div>
                          );
                        })}

                        {totalRows > transaksi.length && (
                          <p className="text-[11px] text-gray-500 pl-4 pt-1">
                            Menampilkan {transaksi.length} dari {totalRows}{" "}
                            transaksi terbaru.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Modal Tambah Kategori Tujuan Baru ────────────────── */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#111823] border border-[#1e293b] rounded-xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
              <p className="text-sm font-semibold text-white">
                Tambah Kategori Tujuan — {style.label}
              </p>
              <button
                onClick={() => setAddModalOpen(false)}
                className="text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddKategori} className="p-5 space-y-4">
              <div>
                <label className="block text-xs text-gray-300 font-medium mb-1.5">
                  Nama Kategori Tujuan
                </label>
                <input
                  type="text"
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  placeholder={
                    pilar === "ASET"
                      ? 'cth: "Piutang Usaha", "Persediaan Komponen"'
                      : pilar === "LIABILITAS"
                      ? 'cth: "Hutang Vendor", "Hutang Leasing"'
                      : 'cth: "Modal Disetor", "Prive Pemilik"'
                  }
                  className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-300 font-medium mb-1.5">
                    Saldo Normal Akun
                  </label>
                  <select
                    value={newSaldoNormal}
                    onChange={(e) =>
                      setNewSaldoNormal(e.target.value as "DEBIT" | "KREDIT")
                    }
                    className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
                  >
                    <option value="DEBIT">DEBIT (Normal Aset)</option>
                    <option value="KREDIT">
                      KREDIT (Normal Liabilitas/Ekuitas/Kontra-Aset)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-gray-300 font-medium mb-1.5">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    value={newUrutan}
                    onChange={(e) => setNewUrutan(e.target.value)}
                    className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {kategoriError && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-lg">
                  {kategoriError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs text-gray-400 hover:text-white border border-[#1e293b]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingKategori}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 ${style.buttonBg}`}
                >
                  {savingKategori ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Simpan Kategori
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Penyesuaian / Adjust Kategori Tujuan ───────── */}
      {adjustModalKat && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#111823] border border-[#1e293b] rounded-xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
              <p className="text-sm font-semibold text-white">
                Adjust / Penyesuaian — {adjustModalKat.nama}
              </p>
              <button
                onClick={() => setAdjustModalKat(null)}
                className="text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjust} className="p-5 space-y-4">
              <div>
                <label className="block text-xs text-gray-300 font-medium mb-1.5">
                  Keterangan Penyesuaian
                </label>
                <input
                  type="text"
                  value={adjDeskripsi}
                  onChange={(e) => setAdjDeskripsi(e.target.value)}
                  placeholder="cth: Penyesuaian Laba (Rugi) Berjalan akhir bulan"
                  className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-300 font-medium mb-1.5">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={adjNominal}
                    onChange={(e) => setAdjNominal(e.target.value)}
                    placeholder="cth: 1500000"
                    className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-sm rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-300 font-medium mb-1.5">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={adjTanggal}
                    onChange={(e) => setAdjTanggal(e.target.value)}
                    className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-300 font-medium mb-1.5">
                  Arah Penyesuaian
                </label>
                <select
                  value={adjPosisi}
                  onChange={(e) =>
                    setAdjPosisi(e.target.value as "DEBIT" | "KREDIT")
                  }
                  className="w-full bg-[#0b1016] border border-[#1e293b] text-gray-200 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-blue-500"
                >
                  <option value={adjustModalKat.saldoNormal}>
                    Menambah Saldo {adjustModalKat.nama} (
                    {adjustModalKat.saldoNormal})
                  </option>
                  <option
                    value={
                      adjustModalKat.saldoNormal === "DEBIT"
                        ? "KREDIT"
                        : "DEBIT"
                    }
                  >
                    Mengurangi Saldo {adjustModalKat.nama} (
                    {adjustModalKat.saldoNormal === "DEBIT"
                      ? "KREDIT"
                      : "DEBIT"}
                    )
                  </option>
                </select>
              </div>

              {adjustError && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-lg">
                  {adjustError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustModalKat(null)}
                  className="px-4 py-2 rounded-lg text-xs text-gray-400 hover:text-white border border-[#1e293b]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAdjust}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 flex items-center gap-1.5"
                >
                  {savingAdjust && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  Simpan Penyesuaian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

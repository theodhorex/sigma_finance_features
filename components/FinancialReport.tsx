"use client";

import { useState, useEffect, useCallback } from "react";
import { Calendar, Download, Loader2 } from "lucide-react";

// ─── Types ────────────────────────────────────────────────

type Entitas = "SEMUA" | "ROBOTICS" | "STORE" | "PROJECT";

interface LabaRugiRow {
  label: string;
  count: number;
  total: number;
}

interface AsetRow {
  namaAset: string;
  kode: string | null;
  lokasi: string | null;
  hargaBeli: number;
  nilaiBuku: number;
}

interface LiabilitasNeracaRow {
  id: string;
  nama: string;
  kategori: string;
  pihakPemberi: string | null;
  nominal: number;
  terbayar: number;
  sisa: number;
  status: string;
}

interface LaporanData {
  generatedAt?: string;
  entitas: Entitas;
  labaRugi: {
    pendapatan: LabaRugiRow[];
    totalPendapatan: number;
    beban: LabaRugiRow[];
    totalBeban: number;
    labaBersih: number;
  };
  neraca: {
    aset:
      | {
          asetLancar?: {
            kasBerjalan?: number;
          };
          asetTetap?: AsetRow[];
          totalAset?: number;
        }
      | AsetRow[];
    totalAset: number;
    liabilitas: LiabilitasNeracaRow[];
    totalLiabilitas: number;
    ekuitas: {
      modalPemilik: number;
      labaDitahan?: number;
      labaRugiBerjalan: number;
      total: number;
    };
    totalPasiva: number;
    isBalanced: boolean;
  };
}

// ─── Helpers ─────────────────────────────────────────────

function formatRp(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);
}

function formatGeneratedDate(isoString: string) {
  const d = new Date(isoString);
  const datePart = d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart}, ${timePart}`;
}

function downloadCSV(filename: string, rows: string[][]) {
  const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Sub-components ───────────────────────────────────────

function SectionLabel({
  color,
  label,
}: {
  color: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-[#1a222f] rounded-md mb-2">
      <span className={`w-2 h-2 rounded-full ${color}`} />
      <span className="text-[10px] font-semibold tracking-widest text-gray-400">
        {label}
      </span>
    </div>
  );
}

function EmptyRow() {
  return (
    <p className="text-xs text-gray-600 italic px-1 py-1">— tidak ada —</p>
  );
}

function AmountRow({
  label,
  amount,
  count,
  color = "text-gray-300",
  bold = false,
}: {
  label: string;
  amount: number;
  count?: number;
  color?: string;
  bold?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-1.5 px-1 ${
        bold ? "border-t border-[#1e293b] mt-2 pt-3" : ""
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`text-xs truncate ${
            bold ? "font-semibold text-white" : "text-gray-400"
          }`}
        >
          {label}
        </span>
        {count !== undefined && (
          <span className="text-[10px] text-gray-600 shrink-0">{count}x</span>
        )}
      </div>
      <span
        className={`text-xs font-medium shrink-0 ml-4 ${
          bold ? `font-bold ${color}` : color
        }`}
      >
        {formatRp(amount)}
      </span>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────

const TABS: { label: string; value: Entitas }[] = [
  { label: "Semua", value: "SEMUA" },
  { label: "Robotics", value: "ROBOTICS" },
  { label: "Store", value: "STORE" },
  { label: "Project", value: "PROJECT" },
];

export default function FinancialReport() {
  const [entitas, setEntitas] = useState<Entitas>("SEMUA");
  const [data, setData] = useState<LaporanData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async (ent: Entitas) => {
    try {
      const now = new Date();
      const res = await fetch(
        `/api/laporan?year=${now.getFullYear()}&month=${now.getMonth()}&entitas=${ent}`
      );
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(entitas);
  }, [entitas, fetchData]);

  // ── CSV Export handlers ───────────────────────────────

  function eksporLabaRugi() {
    if (!data) return;
    const tglGenerate = data.generatedAt
      ? formatGeneratedDate(data.generatedAt)
      : formatGeneratedDate(new Date().toISOString());
    const rows: string[][] = [
      ["RINCIAN LABA RUGI"],
      [`Tanggal Generate: ${tglGenerate}`],
      [""],
      ["PENDAPATAN"],
      ["Lini Bisnis / Sumber", "Jumlah Transaksi", "Total (IDR)"],
      ...data.labaRugi.pendapatan.map((r) => [
        r.label,
        String(r.count),
        String(r.total),
      ]),
      ["TOTAL PENDAPATAN", "", String(data.labaRugi.totalPendapatan)],
      [""],
      ["BEBAN"],
      ["Kategori", "Jumlah Transaksi", "Total (IDR)"],
      ...data.labaRugi.beban.map((r) => [
        r.label,
        String(r.count),
        String(r.total),
      ]),
      ["TOTAL BEBAN", "", String(data.labaRugi.totalBeban)],
      [""],
      ["LABA BERSIH", "", String(data.labaRugi.labaBersih)],
    ];
    downloadCSV("Laba_Rugi.csv", rows);
  }

  function eksporNeraca() {
    if (!data) return;
    const tglGenerate = data.generatedAt
      ? formatGeneratedDate(data.generatedAt)
      : formatGeneratedDate(new Date().toISOString());

    const asetList: AsetRow[] = Array.isArray(data.neraca.aset)
      ? data.neraca.aset
      : (data.neraca.aset?.asetTetap ?? []);

    const kasBerjalan = !Array.isArray(data.neraca.aset)
      ? (data.neraca.aset?.asetLancar?.kasBerjalan ?? 0)
      : 0;

    const rows: string[][] = [
      ["RINCIAN NERACA"],
      [`Tanggal Generate: ${tglGenerate}`],
      [""],
      ["ASET"],
      ["Nama Aset", "Kode", "Lokasi", "Harga Beli (IDR)", "Nilai Buku (IDR)"],
      ...(kasBerjalan !== 0
        ? [["Kas Berjalan (Aset Lancar)", "-", "-", "-", String(kasBerjalan)]]
        : []),
      ...asetList.map((a) => [
        a.namaAset,
        a.kode ?? "",
        a.lokasi ?? "",
        String(a.hargaBeli),
        String(a.nilaiBuku),
      ]),
      ["TOTAL ASET", "", "", "", String(data.neraca.totalAset)],
      [""],
      ["LIABILITAS"],
      ["Nama Kewajiban", "Kategori", "Kreditor", "Nominal Pokok", "Sisa Hutang (IDR)"],
      ...data.neraca.liabilitas.map((l) => [
        l.nama,
        l.kategori,
        l.pihakPemberi ?? "",
        String(l.nominal),
        String(l.sisa),
      ]),
      ["TOTAL LIABILITAS", "", "", "", String(data.neraca.totalLiabilitas)],
      [""],
      ["EKUITAS"],
      ["Modal Pemilik", "", "", "", String(data.neraca.ekuitas.modalPemilik)],
      ["Laba Ditahan", "", "", "", String(data.neraca.ekuitas.labaDitahan ?? 0)],
      [
        "Laba (Rugi) Berjalan",
        "",
        "",
        "",
        String(data.neraca.ekuitas.labaRugiBerjalan),
      ],
      ["TOTAL EKUITAS", "", "", "", String(data.neraca.ekuitas.total)],
      ["TOTAL PASIVA (LIABILITAS + EKUITAS)", "", "", "", String(data.neraca.totalPasiva)],
    ];
    downloadCSV("Neraca.csv", rows);
  }

  // ── Render ────────────────────────────────────────────

  const labaBersihColor =
    data && data.labaRugi.labaBersih >= 0
      ? "text-emerald-400"
      : "text-rose-400";

  const asetList: AsetRow[] = data
    ? Array.isArray(data.neraca.aset)
      ? data.neraca.aset
      : (data.neraca.aset?.asetTetap ?? [])
    : [];

  const kasBerjalan =
    data && !Array.isArray(data.neraca.aset)
      ? (data.neraca.aset?.asetLancar?.kasBerjalan ?? 0)
      : 0;

  return (
    <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden mt-6">
      {/* Header: Tabs + Export Buttons */}
      <div className="px-5 py-4 border-b border-[#1e293b] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Tabs & Tanggal Generate */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.value}
                onClick={() => {
                  setLoading(true);
                  setEntitas(tab.value);
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  entitas === tab.value
                    ? "bg-blue-600 text-white"
                    : "text-gray-400 hover:text-white hover:bg-[#1a222f]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {data?.generatedAt && !loading && (
            <span className="text-[11px] text-gray-400 flex items-center gap-1.5 bg-[#1a222f] px-2.5 py-1 rounded-md border border-[#1e293b]/60">
              <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>
                Digenerate:{" "}
                <span className="text-gray-200 font-medium">
                  {formatGeneratedDate(data.generatedAt)}
                </span>
              </span>
            </span>
          )}
        </div>

        {/* Export buttons */}
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={eksporLabaRugi}
            disabled={loading}
            suppressHydrationWarning
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-gray-400 hover:text-white border border-[#1e293b] hover:border-[#2d3b50] rounded-lg transition-colors disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor Laba Rugi (CSV)
          </button>
          <button
            onClick={eksporNeraca}
            disabled={loading}
            suppressHydrationWarning
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-gray-400 hover:text-white border border-[#1e293b] hover:border-[#2d3b50] rounded-lg transition-colors disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor Neraca (CSV)
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Memuat laporan keuangan...</span>
        </div>
      ) : !data ? (
        <div className="flex items-center justify-center py-12 text-gray-600 text-sm">
          Gagal memuat data.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#1e293b]">
          {/* ── LABA RUGI ──────────────────────────────── */}
          <div className="p-6">
            <h3 className="text-sm font-semibold text-white mb-5">
              Rincian Laba Rugi
            </h3>

            {/* Pendapatan */}
            <SectionLabel color="bg-emerald-400" label="PENDAPATAN" />
            {data.labaRugi.pendapatan.length === 0 ? (
              <EmptyRow />
            ) : (
              data.labaRugi.pendapatan.map((r) => (
                <AmountRow
                  key={r.label}
                  label={r.label}
                  amount={r.total}
                  count={r.count}
                  color="text-emerald-400"
                />
              ))
            )}
            <AmountRow
              label="Total Pendapatan"
              amount={data.labaRugi.totalPendapatan}
              color="text-emerald-400"
              bold
            />

            <div className="my-5" />

            {/* Beban */}
            <SectionLabel color="bg-rose-400" label="BEBAN" />
            {data.labaRugi.beban.length === 0 ? (
              <EmptyRow />
            ) : (
              data.labaRugi.beban.map((r) => (
                <AmountRow
                  key={r.label}
                  label={r.label}
                  amount={r.total}
                  count={r.count}
                  color="text-rose-400"
                />
              ))
            )}
            <AmountRow
              label="Total Beban"
              amount={data.labaRugi.totalBeban}
              color="text-rose-400"
              bold
            />

            <div className="my-5" />

            {/* Laba Bersih */}
            <div className="flex items-center justify-between pt-4 border-t-2 border-[#1e293b]">
              <span className="text-sm font-bold text-white">Laba Bersih</span>
              <span className={`text-sm font-bold ${labaBersihColor}`}>
                {formatRp(data.labaRugi.labaBersih)}
              </span>
            </div>
          </div>

          {/* ── NERACA ──────────────────────────────────── */}
          <div className="p-6">
            <h3 className="text-sm font-semibold text-white mb-5">
              Rincian Neraca
            </h3>

            {/* ASET */}
            <SectionLabel color="bg-blue-400" label="ASET" />
            {kasBerjalan !== 0 && (
              <AmountRow
                label="Kas Berjalan (Aset Lancar)"
                amount={kasBerjalan}
                color="text-blue-400"
              />
            )}
            {asetList.length === 0 && kasBerjalan === 0 ? (
              <EmptyRow />
            ) : (
              asetList.slice(0, 8).map((a) => (
                <AmountRow
                  key={`${a.namaAset}-${a.kode}`}
                  label={`${a.namaAset}${a.kode ? ` (${a.kode})` : ""}`}
                  amount={a.nilaiBuku}
                  color="text-blue-400"
                />
              ))
            )}
            {asetList.length > 8 && (
              <p className="text-[11px] text-gray-600 px-1 mb-1">
                +{asetList.length - 8} aset lainnya...
              </p>
            )}
            <AmountRow
              label="Total Aset"
              amount={data.neraca.totalAset}
              color="text-blue-400"
              bold
            />

            <div className="my-5" />

            {/* LIABILITAS */}
            <SectionLabel color="bg-orange-400" label="LIABILITAS" />
            {data.neraca.liabilitas.length === 0 ? (
              <EmptyRow />
            ) : (
              data.neraca.liabilitas.slice(0, 8).map((l) => (
                <AmountRow
                  key={l.id}
                  label={`${l.nama}${l.pihakPemberi ? ` (${l.pihakPemberi})` : ""}`}
                  amount={l.sisa}
                  color="text-orange-400"
                />
              ))
            )}
            {data.neraca.liabilitas.length > 8 && (
              <p className="text-[11px] text-gray-600 px-1 mb-1">
                +{data.neraca.liabilitas.length - 8} liabilitas lainnya...
              </p>
            )}
            <AmountRow
              label="Total Liabilitas"
              amount={data.neraca.totalLiabilitas}
              color="text-orange-400"
              bold
            />

            <div className="my-5" />

            {/* EKUITAS */}
            <SectionLabel color="bg-purple-400" label="EKUITAS" />
            <AmountRow
              label="Modal Pemilik"
              amount={data.neraca.ekuitas.modalPemilik}
              color="text-purple-300"
            />
            <AmountRow
              label="Laba Ditahan"
              amount={data.neraca.ekuitas.labaDitahan ?? 0}
              color="text-purple-300"
            />
            <AmountRow
              label="Laba (Rugi) Berjalan"
              amount={data.neraca.ekuitas.labaRugiBerjalan}
              color={labaBersihColor}
            />
            <AmountRow
              label="Total Ekuitas"
              amount={data.neraca.ekuitas.total}
              color="text-purple-400"
              bold
            />

            <div className="my-5" />

            {/* Liabilitas + Ekuitas */}
            <div className="flex items-center justify-between pt-4 border-t-2 border-[#1e293b]">
              <span className="text-sm font-bold text-white">
                Liabilitas + Ekuitas
              </span>
              <span className="text-sm font-bold text-purple-400">
                {formatRp(
                  data.neraca.totalLiabilitas + data.neraca.ekuitas.total
                )}
              </span>
            </div>
            {data.neraca.isBalanced && (
              <p className="text-[11px] text-emerald-400 mt-1 text-right flex items-center justify-end gap-1 font-medium">
                <span>✓</span> Neraca Seimbang (Aset = Liabilitas + Ekuitas)
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import AppShell from "@/components/AppShell";
import Link from "next/link";
import SearchBar from "@/components/SearchBar";
import { useState, useEffect, useCallback } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Loader2, Boxes, X } from "lucide-react";

const YEARS = Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - i);

function formatRp(v: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v);
}

interface AsetRow {
  id: string; namaAset: string; kode: string | null; spesifikasi: string | null;
  lokasi: string | null; hargaBeli: number; nilaiResidu: number; umurEkonomisThn: number;
  tahunPembelian: string; keterangan: string | null; nilaiBuku: number;
}
interface Meta { total: number; page: number; totalPages: number; totalNilaiBuku: number; totalHargaBeli: number; }

export default function DetailAsetPage() {
  const [year, setYear] = useState<string>(""); // "" = semua tahun
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<AsetRow[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "25" });
      if (year)   params.set("year", year);
      if (search) params.set("q",    search);
      const res = await fetch(`/api/detail/aset?${params}`);
      if (res.ok) { const d = await res.json(); setRows(d.data); setMeta(d.meta); }
    } finally { setLoading(false); }
  }, [year, page, search]);

  useEffect(() => { setPage(1); }, [year, search]);
  useEffect(() => { fetchData(); }, [fetchData]);

  const depPct = (row: AsetRow) =>
    row.hargaBeli > 0 ? Math.round(((row.hargaBeli - row.nilaiBuku) / row.hargaBeli) * 100) : 0;

  return (
    <AppShell title="Detail Aset" description="Daftar aset dan nilai buku setelah depresiasi">
      {/* ── Back + Filter ──────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <Link href="/" className="flex items-center gap-1.5 text-gray-400 hover:text-white transition-colors text-sm">
          <ChevronLeft className="w-4 h-4" /> Kembali ke Dashboard
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <select value={year} onChange={e => setYear(e.target.value)}
              className="appearance-none bg-[#111823] border border-[#1e293b] text-gray-300 text-xs rounded-lg pl-3 pr-7 py-2 focus:outline-none focus:border-blue-500 cursor-pointer">
              <option value="">Semua Tahun Pembelian</option>
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <SearchBar
            suggestUrl="/api/detail/aset"
            extraParams={year ? { year } : {}}
            placeholder="Cari nama aset..."
            value={search}
            onChange={setSearch}
            accentColor="blue"
          />

          {search && (
            <button
              onClick={() => setSearch("")}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-blue-400 hover:text-white border border-blue-400/30 hover:bg-blue-400/10 rounded-lg transition-colors"
            >
              <X className="w-3 h-3" /> Reset Pencarian
            </button>
          )}
        </div>
      </div>

      {/* ── Summary Cards ──────────────────────────── */}
      {meta && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          {[
            { label: "Total Aset", value: `${meta.total} item`, color: "text-gray-300" },
            { label: "Total Harga Beli", value: formatRp(meta.totalHargaBeli), color: "text-gray-300" },
            { label: "Total Nilai Buku (setelah depresiasi)", value: formatRp(meta.totalNilaiBuku), color: "text-blue-400" },
          ].map(c => (
            <div key={c.label} className="bg-[#111823] border border-[#1e293b] rounded-xl p-4">
              <p className="text-xs text-gray-500 mb-1">{c.label}</p>
              <p className={`text-lg font-bold ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Table ──────────────────────────────────── */}
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e293b] flex items-center gap-2">
          <Boxes className="w-4 h-4 text-blue-400" />
          <p className="text-sm font-semibold text-white">Daftar Aset{year ? ` — Pembelian ${year}` : ""}</p>
          {meta && <span className="text-xs text-gray-500 ml-auto">{meta.total} aset</span>}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-2 text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin" /><span className="text-sm">Memuat data...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-600">
            <Boxes className="w-10 h-10 mb-3" />
            <p className="text-sm">Tidak ada aset ditemukan.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1e293b]">
                  {["Nama Aset","Kode","Lokasi","Harga Beli","Tahun Beli","Umur (Thn)","Nilai Residu","Nilai Buku","Depresiasi"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-gray-500 font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(r => {
                  const pct = depPct(r);
                  return (
                    <tr key={r.id} className="border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors">
                      <td className="px-4 py-3">
                        <p className="text-gray-200 font-medium">{r.namaAset}</p>
                        {r.spesifikasi && <p className="text-gray-600 text-[10px] mt-0.5 truncate max-w-[200px]">{r.spesifikasi}</p>}
                      </td>
                      <td className="px-4 py-3 text-gray-400 font-mono">{r.kode ?? "—"}</td>
                      <td className="px-4 py-3 text-gray-400">{r.lokasi ?? "—"}</td>
                      <td className="px-4 py-3 text-gray-300 whitespace-nowrap">{formatRp(r.hargaBeli)}</td>
                      <td className="px-4 py-3 text-gray-400">
                        {new Date(r.tahunPembelian).getFullYear()}
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-center">{r.umurEkonomisThn} thn</td>
                      <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{formatRp(r.nilaiResidu)}</td>
                      <td className="px-4 py-3 text-blue-400 font-medium whitespace-nowrap">{formatRp(r.nilaiBuku)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-[#1e293b] rounded-full h-1.5">
                            <div className="bg-orange-400 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-gray-500 text-[10px]">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-[#1e293b] flex items-center justify-between">
            <p className="text-xs text-gray-500">Halaman {meta.page} dari {meta.totalPages} ({meta.total} aset)</p>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: Math.min(5, meta.totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(meta.totalPages - 4, page - 2)) + i;
                return (
                  <button key={p} onClick={() => setPage(p)}
                    className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${p === page ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white hover:bg-[#1a222f]"}`}>
                    {p}
                  </button>
                );
              })}
              <button onClick={() => setPage(p => Math.min(meta.totalPages, p + 1))} disabled={page === meta.totalPages}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a222f] disabled:opacity-30 transition-colors">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

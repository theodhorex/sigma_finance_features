export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import AppShell from "@/components/AppShell";
import {
  TrendingUp,
  TrendingDown,
  Scale,
  Boxes,
  FileUp,
} from "lucide-react";
import Link from "next/link";
import FinancialReport from "@/components/FinancialReport";
import FinancialChart from "@/components/FinancialChart";
import PdfGenerator from "@/components/PdfGenerator";
import { calcNilaiBuku } from "@/lib/depresiasi";
import { getExchangeRate } from "@/lib/exchangeRate";

// ─── Helpers ─────────────────────────────────────────────

function formatRp(val: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);
}


function monthName(month: number) {
  return new Date(2000, month).toLocaleString("id-ID", { month: "long" });
}

const STATUS_COLOR: Record<string, string> = {
  PROCESSED: "text-emerald-400 bg-emerald-400/10",
  PENDING: "text-yellow-400 bg-yellow-400/10",
  FAILED: "text-rose-400 bg-rose-400/10",
};

// ─── Server Component ─────────────────────────────────────

export default async function DashboardPage() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  const startOfMonth = new Date(year, month, 1);
  const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);
  const range = { gte: startOfMonth, lte: endOfMonth };

  // ── Fetch semua data secara paralel ───────────────────
  const [pemasukanByMataUang, pengeluaranAgg, allAset, topKategori, recentBatches, usdRate] =
    await Promise.all([
      prisma.pemasukan.groupBy({
        by: ["mataUang"],
        _sum: { diterima: true },
        _count: { id: true },
        where: { tanggal: range },
      }),
      prisma.pengeluaran.aggregate({
        _sum: { nominal: true },
        _count: { id: true },
        where: { tanggal: range },
      }),
      prisma.aset.findMany({
        select: {
          hargaBeli: true,
          nilaiResidu: true,
          umurEkonomisThn: true,
          tahunPembelian: true,
        },
      }),
      prisma.pengeluaran.groupBy({
        by: ["kategori"],
        _sum: { nominal: true },
        _count: { id: true },
        where: { tanggal: range },
        orderBy: { _sum: { nominal: "desc" } },
        take: 5,
      }),
      prisma.uploadBatch.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          _count: { select: { pemasukan: true, pengeluaran: true, aset: true, pindahAkun: true, liabilitas: true } },
        },
      }),
      getExchangeRate("USD", "IDR"),
    ]);

  const totalPemasukan = pemasukanByMataUang.reduce((sum, r) => {
    const rate = r.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    return sum + Number(r._sum.diterima ?? 0) * rate;
  }, 0);
  const totalPemasukanCount = pemasukanByMataUang.reduce((sum, r) => sum + r._count.id, 0);

  const totalPengeluaran = Number(pengeluaranAgg._sum.nominal ?? 0);
  const net = totalPemasukan - totalPengeluaran;

  const totalNilaiBuku = allAset.reduce(
    (acc, a) =>
      acc +
      calcNilaiBuku(
        Number(a.hargaBeli),
        a.nilaiResidu ? Number(a.nilaiResidu) : null,
        a.umurEkonomisThn,
        a.tahunPembelian,
        endOfMonth
      ),
    0
  );

  const summaryCards = [
    {
      label: "Total Pemasukan",
      sublabel: `${monthName(month)} ${year}`,
      value: formatRp(totalPemasukan),
      count: `${totalPemasukanCount} transaksi`,
      icon: TrendingUp,
      color: "text-emerald-400",
      bg: "bg-emerald-400/10",
      border: "border-emerald-400/20",
      href: "/detail/pemasukan",
    },
    {
      label: "Total Pengeluaran",
      sublabel: `${monthName(month)} ${year}`,
      value: formatRp(totalPengeluaran),
      count: `${pengeluaranAgg._count.id} transaksi`,
      icon: TrendingDown,
      color: "text-rose-400",
      bg: "bg-rose-400/10",
      border: "border-rose-400/20",
      href: "/detail/pengeluaran",
    },
    {
      label: "Net (Laba / Rugi)",
      sublabel: `${monthName(month)} ${year}`,
      value: formatRp(net),
      count: net >= 0 ? "Surplus" : "Defisit",
      icon: Scale,
      color: net >= 0 ? "text-blue-400" : "text-orange-400",
      bg: net >= 0 ? "bg-blue-400/10" : "bg-orange-400/10",
      border: net >= 0 ? "border-blue-400/20" : "border-orange-400/20",
      href: null, // tidak ada halaman khusus untuk net
    },
    {
      label: "Nilai Buku Aset",
      sublabel: `${allAset.length} aset terdaftar`,
      value: formatRp(totalNilaiBuku),
      count: "Nilai setelah depresiasi",
      icon: Boxes,
      color: "text-purple-400",
      bg: "bg-purple-400/10",
      border: "border-purple-400/20",
      href: "/detail/aset",
    },
  ];

  return (
    <AppShell
      title="Dashboard"
      description="Ringkasan keuangan dan aktivitas terkini"
    >
      {/* ── Summary Cards ─────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {summaryCards.map((card) => {
          const inner = (
            <>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="text-xs text-gray-400 font-medium">{card.label}</p>
                  <p className="text-[11px] text-gray-600 mt-0.5">{card.sublabel}</p>
                </div>
                <div className={`w-9 h-9 rounded-lg ${card.bg} flex items-center justify-center`}>
                  <card.icon className={`w-5 h-5 ${card.color}`} />
                </div>
              </div>
              <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
              <div className="flex items-center justify-between mt-1">
                <p className="text-xs text-gray-500">{card.count}</p>
                {card.href && <p className="text-[10px] text-gray-600 group-hover:text-gray-400 transition-colors">Lihat detail →</p>}
              </div>
            </>
          );

          const cls = `group bg-[#111823] border ${card.border} rounded-xl p-5 ${card.href ? "cursor-pointer hover:border-opacity-60 hover:bg-[#141e2a] transition-all" : ""}`;

          return card.href ? (
            <Link key={card.label} href={card.href} className={cls}>{inner}</Link>
          ) : (
            <div key={card.label} className={cls}>{inner}</div>
          );
        })}
      </div>

      {/* ── Main Grid ─────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* Top Kategori Pengeluaran */}
        <div className="lg:col-span-5 bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white">Top Kategori Pengeluaran</p>
              <p className="text-[11px] text-gray-500 mt-0.5">{monthName(month)} {year}</p>
            </div>
          </div>

          {topKategori.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-600">
              <TrendingDown className="w-8 h-8 mb-2" />
              <p className="text-sm">Belum ada data pengeluaran bulan ini</p>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {topKategori.map((k, i) => {
                const amount = Number(k._sum.nominal ?? 0);
                const pct = totalPengeluaran > 0 ? (amount / totalPengeluaran) * 100 : 0;
                return (
                  <div key={k.kategori}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-gray-300 truncate max-w-[55%]">
                        {i + 1}. {k.kategori}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-gray-500">{k._count.id}x</span>
                        <span className="text-xs font-medium text-rose-400">
                          {formatRp(amount)}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 bg-[#1e293b] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-500 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Riwayat Upload */}
        <div className="lg:col-span-7 bg-[#111823] border border-[#1e293b] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1e293b] flex items-center justify-between">
            <p className="text-sm font-semibold text-white">Riwayat Upload Terakhir</p>
            <Link
              href="/pencatatan"
              className="flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" />
              Upload Baru
            </Link>
          </div>

          {recentBatches.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-600">
              <FileUp className="w-10 h-10 mb-3" />
              <p className="text-sm font-medium mb-1">Belum ada data yang diunggah</p>
              <p className="text-xs text-center max-w-xs">
                Upload file Pemasukan, Pengeluaran, atau Aset untuk mulai mencatat keuangan secara otomatis.
              </p>
              <Link
                href="/pencatatan"
                className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors"
              >
                Upload Sekarang
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#1e293b]">
                    <th className="text-left px-5 py-3 text-gray-500 font-medium">File</th>
                    <th className="text-center px-3 py-3 font-medium">
                      <span className="text-emerald-400">Pemasukan</span>
                    </th>
                    <th className="text-center px-3 py-3 font-medium">
                      <span className="text-rose-400">Pengeluaran</span>
                    </th>
                    <th className="text-center px-3 py-3 font-medium">
                      <span className="text-blue-400">Aset</span>
                    </th>
                    <th className="text-center px-3 py-3 font-medium">
                      <span className="text-amber-400">Pindah Akun</span>
                    </th>
                    <th className="text-center px-3 py-3 font-medium">
                      <span className="text-orange-400">Liabilitas</span>
                    </th>
                    <th className="text-center px-3 py-3 text-gray-500 font-medium">Status</th>
                    <th className="text-right px-5 py-3 text-gray-500 font-medium">Waktu</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBatches.map((b) => (
                    <tr
                      key={b.id}
                      className="border-b border-[#1e293b]/60 hover:bg-[#1a222f] transition-colors"
                    >
                      <td className="px-5 py-3 max-w-[160px]">
                        <p className="text-gray-200 truncate">{b.filename}</p>
                      </td>
                      <td className="px-3 py-3 text-center">
                        {b._count.pemasukan > 0 ? (
                          <span className="text-emerald-400 font-medium">{b._count.pemasukan} baris</span>
                        ) : (
                          <span className="text-gray-700">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {b._count.pengeluaran > 0 ? (
                          <span className="text-rose-400 font-medium">{b._count.pengeluaran} baris</span>
                        ) : (
                          <span className="text-gray-700">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {b._count.aset > 0 ? (
                          <span className="text-blue-400 font-medium">{b._count.aset} baris</span>
                        ) : (
                          <span className="text-gray-700">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {b._count.pindahAkun > 0 ? (
                          <span className="text-amber-400 font-medium">{b._count.pindahAkun} baris</span>
                        ) : (
                          <span className="text-gray-700">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {b._count.liabilitas > 0 ? (
                          <span className="text-orange-400 font-medium">{b._count.liabilitas} baris</span>
                        ) : (
                          <span className="text-gray-700">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            STATUS_COLOR[b.status] ?? "text-gray-400 bg-gray-400/10"
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right text-gray-500 whitespace-nowrap">
                        {new Date(b.createdAt).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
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
      </div>

      {/* ── Financial Report ──────────────────────────── */}
      <FinancialReport />

      {/* ── Financial Chart ───────────────────────────── */}
      <FinancialChart />

      {/* ── PDF Generator ─────────────────────────────── */}
      <PdfGenerator />
    </AppShell>
  );
}

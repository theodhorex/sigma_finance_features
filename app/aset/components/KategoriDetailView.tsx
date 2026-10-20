import React from "react";
import { formatDate, formatRupiah } from "@/lib/format";
import type { TransaksiItem } from "@/lib/types/neraca";
import ListSummaryCards from "@/app/components/list/ListSummaryCards";
import ListPagination from "@/app/components/list/ListPagination";
import ListTableWrap from "@/app/components/list/ListTableWrap";
import KategoriFilters from "./KategoriFilters";

export interface KategoriDetailViewProps {
  kategori: {
    id: string;
    nama: string;
    slug: string;
    kategoriNeraca: string;
    saldoNormal: string;
    isSistem?: boolean;
  };
  pilarLabel: string;
  basePath: string;
  period: {
    month?: number;
    year?: number;
    label?: string;
    isCumulative: boolean;
  };
  ringkasan: {
    totalDebit: number;
    totalKredit: number;
    saldoNormal: string;
    saldo: number;
    saldoNeraca: number;
  };
  transaksi: TransaksiItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  searchParams: {
    month?: number;
    year?: number;
    q?: string;
    page?: number;
  };
}

export default function KategoriDetailView({
  kategori,
  pilarLabel,
  basePath,
  period,
  ringkasan,
  transaksi,
  pagination,
  searchParams,
}: KategoriDetailViewProps) {
  const cards = [
    {
      title: "Saldo Neraca",
      amount: ringkasan.saldoNeraca,
      sub: `Posisi normal: ${kategori.saldoNormal}`,
      textCls: ringkasan.saldoNeraca >= 0 ? "text-ok" : "text-danger",
    },
    {
      title: "Total Mutasi Debit",
      amount: ringkasan.totalDebit,
      sub: `Akumulasi debit ${period.label ?? "periode ini"}`,
      textCls: "text-fg",
    },
    {
      title: "Total Mutasi Kredit",
      amount: ringkasan.totalKredit,
      sub: `Akumulasi kredit ${period.label ?? "periode ini"}`,
      textCls: "text-fg",
    },
  ];

  const isEmpty = transaksi.length === 0;

  return (
    <div className="space-y-6">
      {/* ── Page Header dengan <h1> Kategori ─────────────────── */}
      <header className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Pilar {pilarLabel}
          </span>
          <span className="inline-flex items-center rounded-md border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-mono text-muted">
            Saldo Normal: {kategori.saldoNormal}
          </span>
          {kategori.isSistem && (
            <span className="inline-flex items-center rounded-md border border-info/20 bg-info/10 px-2 py-0.5 text-[11px] font-medium text-info">
              Akun Sistem
            </span>
          )}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-3xl">
          {kategori.nama}
        </h1>
        <p className="text-xs text-muted">
          Rincian transaksi dan posisi saldo neraca untuk kategori {kategori.nama}
          {period.label ? ` · Periode: ${period.label}` : " · Periode Kumulatif"}
        </p>
      </header>

      {/* ── 3 Kartu Ringkasan ─────────────────────────────────── */}
      <ListSummaryCards
        cards={cards}
        ariaLabel={`Ringkasan saldo ${kategori.nama}`}
        gridCols="grid-cols-1 sm:grid-cols-3"
      />

      {/* ── Filter Bar & Pencarian ───────────────────────────── */}
      <KategoriFilters
        month={searchParams.month}
        year={searchParams.year}
        q={searchParams.q ?? ""}
        basePath={basePath}
        totalFound={pagination.total}
      />

      {/* ── Tabel Transaksi & Paginasi ────────────────────────── */}
      <section
        aria-labelledby="tabel-transaksi-heading"
        className="card overflow-hidden"
      >
        <div className="card-head">
          <div>
            <h2 id="tabel-transaksi-heading" className="card-title">
              Rincian Transaksi Jurnal
              {period.label && (
                <span className="font-normal text-muted ml-1.5">
                  · {period.label}
                </span>
              )}
            </h2>
            <p className="card-sub">
              Daftar mutasi debit dan kredit yang mempengaruhi saldo kategori ini
            </p>
          </div>
          <span className="text-xs text-muted">
            {pagination.total.toLocaleString("id-ID")} mutasi tercatat
          </span>
        </div>

        <ListTableWrap
          ariaLabel={`Tabel transaksi kategori ${kategori.nama}`}
          isEmpty={isEmpty}
          emptyProps={{
            title: "Belum ada transaksi",
            description: `Tidak ada mutasi jurnal pada kategori ${kategori.nama} untuk filter yang dipilih.`,
          }}
        >
          <colgroup>
            <col className="w-24 sm:w-28" />
            <col />
            <col className="w-24 sm:w-32" />
            <col className="w-24 sm:w-32" />
            <col className="hidden sm:table-column sm:w-28" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Tanggal</th>
              <th scope="col">Deskripsi</th>
              <th scope="col" className="num">
                Debit
              </th>
              <th scope="col" className="num">
                Kredit
              </th>
              <th scope="col" className="hidden sm:table-cell">
                Sumber
              </th>
            </tr>
          </thead>
          <tbody>
            {transaksi.map((t) => (
              <tr key={t.id}>
                <td className="whitespace-nowrap text-xs text-muted">
                  {formatDate(t.tanggal)}
                </td>
                <td className="truncate text-xs font-medium text-fg" title={t.deskripsi ?? ""}>
                  {t.deskripsi || "—"}
                </td>
                <td className="num whitespace-nowrap text-xs font-mono">
                  {t.debit > 0 ? (
                    <span className="text-ok font-semibold">
                      {formatRupiah(t.debit)}
                    </span>
                  ) : (
                    <span className="text-muted/60">—</span>
                  )}
                </td>
                <td className="num whitespace-nowrap text-xs font-mono">
                  {t.kredit > 0 ? (
                    <span className="text-danger font-semibold">
                      {formatRupiah(t.kredit)}
                    </span>
                  ) : (
                    <span className="text-muted/60">—</span>
                  )}
                </td>
                <td className="hidden sm:table-cell whitespace-nowrap text-xs">
                  <span className="inline-flex items-center rounded border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-mono text-muted">
                    {t.sumber}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </ListTableWrap>

        <ListPagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          basePath={basePath}
          params={{
            month: searchParams.month,
            year: searchParams.year,
            q: searchParams.q || undefined,
          }}
          itemLabel="transaksi"
          ariaLabel={`Paginasi transaksi ${kategori.nama}`}
        />
      </section>
    </div>
  );
}

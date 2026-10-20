"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PengeluaranOptions } from "@/lib/types/pengeluaran";
import ListMonthYearSelect from "@/app/components/list/ListMonthYearSelect";
import ListFilterSelect from "@/app/components/list/ListFilterSelect";
import ListSearchInput from "@/app/components/list/ListSearchInput";
import { CloseIcon } from "@/app/components/list/icons";

interface Props {
  month: number;
  year: number;
  q: string;
  kategori: string;
  sumberAkun: string;
  mataUang: string;
  options: PengeluaranOptions;
  totalFound: number;
}

export default function PengeluaranFilters({
  month,
  year,
  q,
  kategori,
  sumberAkun,
  mataUang,
  options,
  totalFound,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function applyFilter(changes: {
    month?: number;
    year?: number;
    kategori?: string;
    sumberAkun?: string;
    mataUang?: string;
    q?: string;
  }) {
    const nextMonth = changes.month !== undefined ? changes.month : month;
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextKat = changes.kategori !== undefined ? changes.kategori : kategori;
    const nextSumber = changes.sumberAkun !== undefined ? changes.sumberAkun : sumberAkun;
    const nextMataUang = changes.mataUang !== undefined ? changes.mataUang : mataUang;
    const nextQ = changes.q !== undefined ? changes.q : q;

    const sp = new URLSearchParams();
    sp.set("month", String(nextMonth));
    sp.set("year", String(nextYear));
    if (nextKat) sp.set("kategori", nextKat);
    if (nextSumber) sp.set("sumberAkun", nextSumber);
    if (nextMataUang) sp.set("mataUang", nextMataUang);
    if (nextQ.trim()) sp.set("q", nextQ.trim());

    startTransition(() => {
      router.push(`/pengeluaran?${sp.toString()}`);
    });
  }

  const hasFilter = Boolean(kategori || sumberAkun || mataUang || q);

  return (
    <section aria-label="Filter Pengeluaran" className="card p-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* Pemilih Bulan & Tahun */}
        <ListMonthYearSelect
          month={month}
          year={year}
          onMonthChange={(m) => applyFilter({ month: m })}
          onYearChange={(y) => applyFilter({ year: y })}
          monthId="pengeluaran-bulan"
          yearId="pengeluaran-tahun"
        />

        <div className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        {/* Filter Kategori */}
        <ListFilterSelect
          id="filter-kategori"
          label="Filter Kategori"
          value={kategori}
          onChange={(val) => applyFilter({ kategori: val })}
          options={options.kategori}
          placeholder="Semua Kategori"
          activeClass="border-bad text-bad font-semibold"
          minWidth="min-w-[160px]"
        />

        {/* Filter Sumber Akun */}
        <ListFilterSelect
          id="filter-sumber-akun"
          label="Filter Sumber Akun"
          value={sumberAkun}
          onChange={(val) => applyFilter({ sumberAkun: val })}
          options={options.sumberAkun}
          placeholder="Semua Sumber Akun"
          activeClass="border-warn text-warn font-semibold"
          minWidth="min-w-[150px]"
        />

        {/* Filter Mata Uang */}
        <ListFilterSelect
          id="filter-mata-uang"
          label="Filter Mata Uang"
          value={mataUang}
          onChange={(val) => applyFilter({ mataUang: val })}
          options={options.mataUang}
          placeholder="Semua Mata Uang"
          activeClass="border-info text-info font-semibold"
          minWidth="min-w-[130px]"
        />

        {/* Pencarian Nama Transaksi dengan Auto-Suggest */}
        <ListSearchInput
          id="search-pengeluaran"
          label="Cari transaksi pengeluaran"
          placeholder="Cari nama pengeluaran..."
          value={q}
          onSearch={(val) => applyFilter({ q: val })}
          suggestUrl="/api/pengeluaran"
          suggestParams={{
            month,
            year,
            kategori,
            sumberAkun,
            mataUang,
          }}
          listboxId="pengeluaran-suggest-list"
        />

        {/* Tombol Hapus / Reset Filter */}
        {hasFilter && (
          <button
            type="button"
            onClick={() =>
              applyFilter({
                kategori: "",
                sumberAkun: "",
                mataUang: "",
                q: "",
              })
            }
            className="btn btn-ghost h-9 border-bad/30 text-xs text-bad hover:bg-bad/10 hover:text-bad"
          >
            <CloseIcon /> Reset Filter
          </button>
        )}

        {/* Info Jumlah Hasil */}
        <div className="ml-auto text-xs text-muted">
          <span>{totalFound} transaksi ditemukan</span>
        </div>
      </div>
    </section>
  );
}

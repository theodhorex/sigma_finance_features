"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PemasukanOptions } from "@/lib/types/pemasukan";
import ListMonthYearSelect from "@/app/components/list/ListMonthYearSelect";
import ListFilterSelect from "@/app/components/list/ListFilterSelect";
import ListSearchInput from "@/app/components/list/ListSearchInput";
import { CloseIcon } from "@/app/components/list/icons";

interface Props {
  month: number;
  year: number;
  q: string;
  liniBisnis: string;
  akunTujuan: string;
  mataUang: string;
  options: PemasukanOptions;
  totalFound: number;
}

export default function PemasukanFilters({
  month,
  year,
  q,
  liniBisnis,
  akunTujuan,
  mataUang,
  options,
  totalFound,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function applyFilter(changes: {
    month?: number;
    year?: number;
    liniBisnis?: string;
    akunTujuan?: string;
    mataUang?: string;
    q?: string;
  }) {
    const nextMonth = changes.month !== undefined ? changes.month : month;
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextLini = changes.liniBisnis !== undefined ? changes.liniBisnis : liniBisnis;
    const nextAkun = changes.akunTujuan !== undefined ? changes.akunTujuan : akunTujuan;
    const nextMataUang = changes.mataUang !== undefined ? changes.mataUang : mataUang;
    const nextQ = changes.q !== undefined ? changes.q : q;

    const sp = new URLSearchParams();
    sp.set("month", String(nextMonth));
    sp.set("year", String(nextYear));
    if (nextLini) sp.set("liniBisnis", nextLini);
    if (nextAkun) sp.set("akunTujuan", nextAkun);
    if (nextMataUang) sp.set("mataUang", nextMataUang);
    if (nextQ.trim()) sp.set("q", nextQ.trim());

    startTransition(() => {
      router.push(`/pemasukan?${sp.toString()}`);
    });
  }

  const hasFilter = Boolean(liniBisnis || akunTujuan || mataUang || q);

  return (
    <section aria-label="Filter Pemasukan" className="card p-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* Pemilih Bulan & Tahun */}
        <ListMonthYearSelect
          month={month}
          year={year}
          onMonthChange={(m) => applyFilter({ month: m })}
          onYearChange={(y) => applyFilter({ year: y })}
          monthId="pemasukan-bulan"
          yearId="pemasukan-tahun"
        />

        <div className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        {/* Filter Lini Bisnis */}
        <ListFilterSelect
          id="filter-lini-bisnis"
          label="Filter Lini Bisnis"
          value={liniBisnis}
          onChange={(val) => applyFilter({ liniBisnis: val })}
          options={options.liniBisnis}
          placeholder="Semua Lini Bisnis"
          activeClass="border-ok text-ok font-semibold"
          minWidth="min-w-[160px]"
        />

        {/* Filter Akun Tujuan */}
        <ListFilterSelect
          id="filter-akun-tujuan"
          label="Filter Akun Tujuan"
          value={akunTujuan}
          onChange={(val) => applyFilter({ akunTujuan: val })}
          options={options.akunTujuan}
          placeholder="Semua Akun Tujuan"
          activeClass="border-info text-info font-semibold"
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
          activeClass="border-warn text-warn font-semibold"
          minWidth="min-w-[130px]"
        />

        {/* Pencarian Keterangan dengan Auto-Suggest */}
        <ListSearchInput
          id="search-keterangan"
          label="Cari transaksi keterangan"
          placeholder="Cari keterangan..."
          value={q}
          onSearch={(val) => applyFilter({ q: val })}
          suggestUrl="/api/pemasukan"
          suggestParams={{
            month,
            year,
            liniBisnis,
            akunTujuan,
            mataUang,
          }}
          listboxId="pemasukan-suggest-list"
        />

        {/* Tombol Hapus / Reset Filter */}
        {hasFilter && (
          <button
            type="button"
            onClick={() =>
              applyFilter({
                liniBisnis: "",
                akunTujuan: "",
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

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PindahAkunOptions } from "@/lib/types/pindah-akun";
import ListMonthYearSelect from "@/app/components/list/ListMonthYearSelect";
import ListFilterSelect from "@/app/components/list/ListFilterSelect";
import ListSearchInput from "@/app/components/list/ListSearchInput";
import { CloseIcon, DownloadIcon } from "@/app/components/list/icons";

interface Props {
  month: number;
  year: number;
  q: string;
  dariAkun: string;
  keAkun: string;
  options: PindahAkunOptions;
  totalFound: number;
}

export default function PindahAkunFilters({
  month,
  year,
  q,
  dariAkun,
  keAkun,
  options,
  totalFound,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function applyFilter(changes: {
    month?: number;
    year?: number;
    dariAkun?: string;
    keAkun?: string;
    q?: string;
  }) {
    const nextMonth = changes.month !== undefined ? changes.month : month;
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextDari = changes.dariAkun !== undefined ? changes.dariAkun : dariAkun;
    const nextKe = changes.keAkun !== undefined ? changes.keAkun : keAkun;
    const nextQ = changes.q !== undefined ? changes.q : q;

    const sp = new URLSearchParams();
    sp.set("month", String(nextMonth));
    sp.set("year", String(nextYear));
    if (nextDari) sp.set("dariAkun", nextDari);
    if (nextKe) sp.set("keAkun", nextKe);
    if (nextQ.trim()) sp.set("q", nextQ.trim());

    startTransition(() => {
      router.push(`/pindah-akun?${sp.toString()}`);
    });
  }

  const exportParams = new URLSearchParams({
    month: String(month),
    year: String(year),
  });
  if (dariAkun) exportParams.set("dariAkun", dariAkun);
  if (keAkun) exportParams.set("keAkun", keAkun);
  const exportHref = `/api/pindah-akun/export?${exportParams.toString()}`;

  const hasFilter = Boolean(dariAkun || keAkun || q);

  return (
    <section aria-label="Filter Pindah Akun" className="card p-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* Pemilih Bulan & Tahun */}
        <ListMonthYearSelect
          month={month}
          year={year}
          onMonthChange={(m) => applyFilter({ month: m })}
          onYearChange={(y) => applyFilter({ year: y })}
          monthId="pindah-akun-bulan"
          yearId="pindah-akun-tahun"
        />

        <div className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        {/* Filter Akun Asal */}
        <ListFilterSelect
          id="filter-dari-akun"
          label="Filter Akun Asal"
          value={dariAkun}
          onChange={(val) => applyFilter({ dariAkun: val })}
          options={options.dariAkun}
          placeholder="Semua Akun Asal"
          activeClass="border-warn text-warn font-semibold"
          minWidth="min-w-[160px]"
        />

        {/* Filter Akun Tujuan */}
        <ListFilterSelect
          id="filter-ke-akun"
          label="Filter Akun Tujuan"
          value={keAkun}
          onChange={(val) => applyFilter({ keAkun: val })}
          options={options.keAkun}
          placeholder="Semua Akun Tujuan"
          activeClass="border-info text-info font-semibold"
          minWidth="min-w-[160px]"
        />

        {/* Pencarian Akun / Catatan dengan Auto-Suggest */}
        <ListSearchInput
          id="search-pindah-akun"
          label="Cari transaksi pindah akun"
          placeholder="Cari akun atau catatan..."
          value={q}
          onSearch={(val) => applyFilter({ q: val })}
          suggestUrl="/api/pindah-akun"
          suggestParams={{
            month,
            year,
            dariAkun,
            keAkun,
          }}
          listboxId="pindah-akun-suggest-list"
        />

        {/* Tombol Ekspor CSV */}
        <a
          href={exportHref}
          download
          className="btn btn-ghost h-9 border-ok/30 text-xs text-ok hover:bg-ok/10 hover:text-ok flex items-center gap-1.5"
          title="Unduh data mutasi pindah akun ke CSV"
        >
          <DownloadIcon />
          <span>Ekspor CSV</span>
        </a>

        {/* Tombol Hapus / Reset Filter */}
        {hasFilter && (
          <button
            type="button"
            onClick={() =>
              applyFilter({
                dariAkun: "",
                keAkun: "",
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

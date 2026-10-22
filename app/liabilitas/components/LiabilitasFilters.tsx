"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { MONTH_NAMES } from "@/lib/format";
import type { LiabilitasOptions } from "@/lib/types/liabilitas";
import { ExportButton } from "@/app/components/ui/ExportButton";
import { MonthYearPicker } from "@/app/components/ui/MonthYearPicker";
import { SegmentedControl } from "@/app/components/ui/SegmentedControl";
import ListSearchInput from "@/app/components/list/ListSearchInput";
import { CloseIcon } from "@/app/components/list/icons";
import {
  buildLiabilitasExportUrl,
  buildLiabilitasFilterUrl,
  buildLiabilitasSuggestParams,
  type LiabilitasFilterState,
  type LiabilitasMode,
} from "../lib/filterUrl";
import LiabilitasCategoryStatusFilters from "./LiabilitasCategoryStatusFilters";

interface Props extends LiabilitasFilterState {
  options: LiabilitasOptions;
  totalFound: number;
  basePath?: string;
  lockedKategori?: string;
}

const YEARS = Array.from({ length: 6 }, (_, i) => 2026 - i);

const MODE_ITEMS: { value: LiabilitasMode; label: string }[] = [
  { value: "OUTSTANDING", label: "Kewajiban Berjalan (Outstanding)" },
  { value: "ORIGINATION", label: "Pencatatan Baru (Origination)" },
];

/** Bilah filter ringkas satu baris: mode, periode, kategori, status, pencarian, reset, dan ekspor. */
export default function LiabilitasFilters({
  mode,
  month,
  year,
  q,
  kategori,
  status,
  options,
  totalFound,
  basePath = "/liabilitas",
  lockedKategori,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const state: LiabilitasFilterState = { mode, month, year, q, kategori, status };

  function applyFilter(changes: Partial<LiabilitasFilterState>) {
    const targetUrl = buildLiabilitasFilterUrl(basePath, { ...state, ...changes }, lockedKategori);
    startTransition(() => {
      router.push(targetUrl, { scroll: false });
    });
  }

  const hasFilter = Boolean((!lockedKategori && kategori) || status || q);

  return (
    <section aria-label="Filter dan Pengaturan Liabilitas" className="card p-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <SegmentedControl
          accessibleLabel="Mode Tampilan Liabilitas"
          items={MODE_ITEMS}
          selectedItem={mode}
          onSelectionChange={(next) => applyFilter({ mode: next })}
        />

        <MonthYearPicker
          selectedMonth={month}
          selectedYear={year}
          monthOptions={MONTH_NAMES}
          yearRange={YEARS}
          monthId="liabilitas-bulan"
          yearId="liabilitas-tahun"
          onPeriodChange={(nextMonth, nextYear) => applyFilter({ month: nextMonth, year: nextYear })}
        />

        <LiabilitasCategoryStatusFilters
          kategori={kategori}
          status={status}
          kategoriOptions={options.kategori}
          lockedKategori={lockedKategori}
          onKategoriChange={(value) => applyFilter({ kategori: value })}
          onStatusChange={(value) => applyFilter({ status: value })}
        />

        <ListSearchInput
          id="search-liabilitas"
          label="Cari liabilitas atau kreditor"
          placeholder="Cari kewajiban / kreditor / catatan..."
          value={q}
          onSearch={(value) => applyFilter({ q: value })}
          suggestUrl="/api/liabilitas"
          suggestParams={buildLiabilitasSuggestParams(state, lockedKategori)}
          listboxId="liabilitas-suggest-list"
          minWidth="min-w-52"
        />

        {hasFilter && (
          <button
            type="button"
            onClick={() => applyFilter({ kategori: "", status: "", q: "" })}
            className="btn btn-ghost h-9 border-bad/30 text-xs text-bad hover:bg-bad/10 hover:text-bad cursor-pointer"
          >
            <CloseIcon /> Reset Filter
          </button>
        )}

        <div className="ml-auto text-xs text-muted">
          <span>{totalFound} kewajiban ditemukan</span>
        </div>

        <ExportButton
          downloadUrl={buildLiabilitasExportUrl(state, lockedKategori)}
          accessibleLabel="Ekspor daftar liabilitas aktif ke CSV"
        />
      </div>
    </section>
  );
}

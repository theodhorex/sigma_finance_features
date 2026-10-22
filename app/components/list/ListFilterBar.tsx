"use client";

import React, { useTransition } from "react";
import { useRouter } from "next/navigation";
import { MonthYearPicker } from "@/app/components/ui/MonthYearPicker";
import { SelectField } from "@/app/components/ui/SelectField";
import { ExportButton } from "@/app/components/ui/ExportButton";
import ListSearchInput from "./ListSearchInput";
import { CloseIcon } from "./icons";
import { buildTransactionListUrl } from "./helpers";

export interface ListFilterFieldConfig {
  key: string;
  label: string;
  value: string;
  options: string[];
  placeholder?: string;
  activeClass?: string;
  minWidth?: string;
}

export interface ListFilterSearchConfig {
  id?: string;
  label?: string;
  placeholder?: string;
  value: string;
  suggestUrl?: string;
  suggestParams?: Record<string, string | number | undefined | null>;
  listboxId?: string;
  minWidth?: string;
}

export interface ListFilterBarProps {
  basePath: string;
  ariaLabel: string;
  month: number;
  year: number;
  filters: ListFilterFieldConfig[];
  search?: ListFilterSearchConfig;
  exportUrl?: string;
  exportLabel?: string;
  exportAccessibleLabel?: string;
  totalFound?: number;
  itemLabel?: string;
  className?: string;
}

export default function ListFilterBar({
  basePath,
  ariaLabel,
  month,
  year,
  filters,
  search,
  exportUrl,
  exportLabel = "Ekspor CSV",
  exportAccessibleLabel,
  totalFound,
  itemLabel = "transaksi",
  className = "",
}: ListFilterBarProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const slug = basePath.replace(/^\//, "");

  function applyFilter(changes: {
    month?: number;
    year?: number;
    filters?: Record<string, string>;
    q?: string;
  }) {
    const nextMonth = changes.month !== undefined ? changes.month : month;
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextQ = changes.q !== undefined ? changes.q : (search?.value ?? "");

    const queryParams: Record<string, string | number | undefined | null> = {
      month: nextMonth,
      year: nextYear,
    };

    for (const f of filters) {
      const val =
        changes.filters && f.key in changes.filters
          ? changes.filters[f.key]
          : f.value;
      if (val) {
        queryParams[f.key] = val;
      }
    }

    if (nextQ.trim()) {
      queryParams.q = nextQ.trim();
    }

    const nextUrl = buildTransactionListUrl(basePath, queryParams);
    startTransition(() => {
      router.push(nextUrl, { scroll: false });
    });
  }

  function handleReset() {
    const resetFilters: Record<string, string> = {};
    for (const f of filters) {
      resetFilters[f.key] = "";
    }
    applyFilter({ filters: resetFilters, q: "" });
  }

  const hasFilter =
    filters.some((f) => Boolean(f.value)) || Boolean(search?.value?.trim());

  const autoSuggestParams: Record<string, string | number | undefined | null> = {
    month,
    year,
  };
  for (const f of filters) {
    if (f.value) {
      autoSuggestParams[f.key] = f.value;
    }
  }

  return (
    <section aria-label={ariaLabel} className={`card p-3 sm:p-4 ${className}`.trim()}>
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        {/* Pemilih Periode Bulan & Tahun */}
        <MonthYearPicker
          selectedMonth={month}
          selectedYear={year}
          yearRange={[2026, 2025, 2024, 2023, 2022, 2021]}
          onPeriodChange={(m, y) => applyFilter({ month: m, year: y })}
          monthId={`${slug}-bulan`}
          yearId={`${slug}-tahun`}
        />

        <div className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        {/* Kontrol Penyaringan Spesifik */}
        {filters.map((filter) => (
          <SelectField
            key={filter.key}
            id={`filter-${filter.key}`}
            accessibleLabel={filter.label}
            value={filter.value}
            onChange={(e) =>
              applyFilter({ filters: { [filter.key]: e.target.value } })
            }
            emptyOptionLabel={filter.placeholder ?? `Semua ${filter.label}`}
            options={filter.options.map((opt) => ({ value: opt, label: opt }))}
            wrapperClassName={filter.minWidth ?? "min-w-[140px]"}
            className={
              filter.value
                ? (filter.activeClass ?? "border-ok text-ok font-semibold")
                : ""
            }
          />
        ))}

        {/* Pencarian dengan Auto-Suggest */}
        {search && (
          <ListSearchInput
            id={search.id ?? `search-${slug}`}
            label={search.label ?? "Cari"}
            placeholder={search.placeholder ?? "Cari..."}
            value={search.value}
            onSearch={(val) => applyFilter({ q: val })}
            suggestUrl={search.suggestUrl}
            suggestParams={search.suggestParams ?? autoSuggestParams}
            listboxId={search.listboxId ?? `${slug}-suggest-list`}
            minWidth={search.minWidth ?? "min-w-[200px]"}
          />
        )}

        {/* Tombol Ekspor Opsional */}
        {exportUrl && (
          <ExportButton
            downloadUrl={exportUrl}
            accessibleLabel={
              exportAccessibleLabel ?? `Unduh data ${slug} ke CSV`
            }
            buttonLabel={exportLabel}
          />
        )}

        {/* Tombol Atur Ulang Filter */}
        {hasFilter && (
          <button
            type="button"
            onClick={handleReset}
            className="btn btn-ghost h-9 border-bad/30 text-xs text-bad hover:bg-bad/10 hover:text-bad flex items-center gap-1.5"
          >
            <CloseIcon />
            <span>Atur Ulang</span>
          </button>
        )}

        {/* Info Jumlah Hasil */}
        {totalFound !== undefined && (
          <div className="ml-auto text-xs text-muted">
            <span>
              {totalFound} {itemLabel} ditemukan
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

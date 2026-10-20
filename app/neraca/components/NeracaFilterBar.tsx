"use client";

import ListMonthYearSelect from "@/app/components/list/ListMonthYearSelect";
import type { PilarTheme } from "../lib/format";
import { PlusIcon } from "./NeracaIcons";

interface NeracaFilterBarProps {
  month: number;
  year: number;
  showInactive: boolean;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  onToggleInactive: (show: boolean) => void;
  onAddClick: () => void;
  theme: PilarTheme;
}

export default function NeracaFilterBar({
  month,
  year,
  showInactive,
  onMonthChange,
  onYearChange,
  onToggleInactive,
  onAddClick,
  theme,
}: NeracaFilterBarProps) {
  return (
    <div className="card p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
      {/* Kiri: Filter Periode & Toggle Nonaktif */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <ListMonthYearSelect
          month={month}
          year={year}
          onMonthChange={onMonthChange}
          onYearChange={onYearChange}
        />

        <div className="h-4 w-px bg-line hidden sm:block" />

        <label className="flex items-center gap-2 text-xs text-muted hover:text-fg cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => onToggleInactive(e.target.checked)}
            className="rounded border-line text-accent focus:ring-accent size-3.5"
          />
          <span>Tampilkan Nonaktif</span>
        </label>
      </div>

      {/* Kanan: Tombol Tambah Kategori */}
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onAddClick}
          className="btn bg-accent hover:bg-accent/90 text-white text-xs font-semibold flex items-center gap-1.5 w-full sm:w-auto justify-center"
        >
          <PlusIcon className="size-3.5" />
          <span>Tambah Kategori ({theme.label})</span>
        </button>
      </div>
    </div>
  );
}

// Komponen pemilih bulan dan tahun terintegrasi untuk penyaringan periode waktu.

"use client";

import React, { useId } from "react";

export const INDONESIAN_MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export interface MonthYearPickerProperties {
  selectedMonth: number;
  selectedYear: number;
  monthOptions?: readonly string[];
  yearRange?: number[];
  onPeriodChange: (month: number, year: number) => void;
  monthAccessibleLabel?: string;
  yearAccessibleLabel?: string;
  monthId?: string;
  yearId?: string;
  className?: string;
}

function ChevronDownIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="size-4"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.22 8.22a.75.75 0 011.06 0L10 11.94l3.72-3.72a.75.75 0 111.06 1.06l-4.25 4.25a.75.75 0 01-1.06 0L5.22 9.28a.75.75 0 010-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function MonthYearPicker({
  selectedMonth,
  selectedYear,
  monthOptions = INDONESIAN_MONTH_NAMES,
  yearRange,
  onPeriodChange,
  monthAccessibleLabel = "Pilih Bulan",
  yearAccessibleLabel = "Pilih Tahun",
  monthId,
  yearId,
  className = "",
}: MonthYearPickerProperties) {
  const generatedId = useId();
  const actualMonthId = monthId ?? `picker-month-${generatedId}`;
  const actualYearId = yearId ?? `picker-year-${generatedId}`;

  // Tentukan daftar tahun: gunakan yearRange bila ada, atau rentang default di sekitar tahun terpilih
  const baseYears = yearRange ?? Array.from({ length: 6 }, (_, index) => selectedYear - 3 + index);
  const years = baseYears.includes(selectedYear)
    ? baseYears
    : [...baseYears, selectedYear].sort((a, b) => a - b);

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {/* Pemilih Bulan */}
      <div className="relative min-w-[130px]">
        <label htmlFor={actualMonthId} className="sr-only">
          {monthAccessibleLabel}
        </label>
        <select
          id={actualMonthId}
          aria-label={monthAccessibleLabel}
          value={selectedMonth}
          onChange={(event) => onPeriodChange(Number(event.target.value), selectedYear)}
          className="field appearance-none cursor-pointer pr-8 text-xs font-medium"
        >
          {monthOptions.map((name, index) => (
            <option key={name} value={index + 1}>
              {name}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
          <ChevronDownIcon />
        </span>
      </div>

      {/* Pemilih Tahun */}
      <div className="relative min-w-[100px]">
        <label htmlFor={actualYearId} className="sr-only">
          {yearAccessibleLabel}
        </label>
        <select
          id={actualYearId}
          aria-label={yearAccessibleLabel}
          value={selectedYear}
          onChange={(event) => onPeriodChange(selectedMonth, Number(event.target.value))}
          className="field appearance-none cursor-pointer pr-8 text-xs font-medium"
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
          <ChevronDownIcon />
        </span>
      </div>
    </div>
  );
}

// Komponen pemilih bulan dan tahun terintegrasi untuk penyaringan periode waktu.

"use client";

import React, { useId } from "react";
import { Select } from "@/app/components/ui/Select";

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
        <Select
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
        </Select>
      </div>

      {/* Pemilih Tahun */}
      <div className="relative min-w-[100px]">
        <label htmlFor={actualYearId} className="sr-only">
          {yearAccessibleLabel}
        </label>
        <Select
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
        </Select>
      </div>
    </div>
  );
}

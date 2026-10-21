"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { MONTH_NAMES } from "@/lib/format";
import type { Entity } from "@/lib/types/dashboard";
import { buildPeriodHref } from "./periodHelpers";

interface PeriodPickerProps {
  month: number;
  year: number;
  currentMonth: number;
  currentYear: number;
  entity: Entity;
}

const field = "field w-auto min-w-28";

export default function PeriodPicker({
  month,
  year,
  currentMonth,
  currentYear,
  entity,
}: PeriodPickerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const baseYears = Array.from({ length: 5 }, (_, i) => currentYear - 3 + i);
  const years = baseYears.includes(year)
    ? baseYears
    : [...baseYears, year].sort((a, b) => a - b);

  const isCurrentPeriod = month === currentMonth && year === currentYear;

  function handleChange(nextMonth: number, nextYear: number) {
    const href = buildPeriodHref(
      "/",
      { month: nextMonth, year: nextYear },
      { entity: entity !== "all" ? entity : undefined }
    );
    startTransition(() => {
      router.replace(href);
    });
  }

  return (
    <section
      aria-label="Pemilih periode dashboard"
      aria-busy={isPending}
      className="card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-fg">
          Periode Dashboard:{" "}
          <span className="text-info">
            {MONTH_NAMES[month - 1]} {year}
          </span>
        </p>
        <p className="text-xs text-muted">
          Mengatur periode kartu ringkasan, kategori pengeluaran, dan laporan keuangan
        </p>
      </div>

      <div className="flex max-w-full flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="dashboard-month" className="text-xs font-medium text-muted">
            Bulan
          </label>
          <select
            id="dashboard-month"
            className={field}
            value={month}
            onChange={(e) => handleChange(Number(e.target.value), year)}
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="dashboard-year" className="text-xs font-medium text-muted">
            Tahun
          </label>
          <select
            id="dashboard-year"
            className="field w-auto min-w-24"
            value={year}
            onChange={(e) => handleChange(month, Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          aria-pressed={isCurrentPeriod}
          onClick={() => handleChange(currentMonth, currentYear)}
          className="btn btn-ghost"
        >
          Bulan ini
        </button>
      </div>
    </section>
  );
}

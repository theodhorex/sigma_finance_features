"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { MONTH_NAMES } from "@/lib/format";
import type { Entity } from "@/lib/types/dashboard";
import { buildPeriodHref } from "./periodHelpers";
import { MonthYearPicker } from "./ui/MonthYearPicker";

interface PeriodPickerProps {
  month: number;
  year: number;
  currentMonth: number;
  currentYear: number;
  entity: Entity;
}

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
      router.replace(href, { scroll: false });
    });
  }

  return (
    <section
      aria-label="Pemilih periode Dashboard"
      aria-busy={isPending}
      className="card flex flex-wrap items-center justify-between gap-3 px-5 py-2.5"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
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

      <div className="flex items-center gap-2">
        <MonthYearPicker
          selectedMonth={month}
          selectedYear={year}
          monthOptions={MONTH_NAMES}
          yearRange={years}
          onPeriodChange={handleChange}
          monthAccessibleLabel="Bulan"
          yearAccessibleLabel="Tahun"
          monthId="dashboard-month"
          yearId="dashboard-year"
        />
        <button
          type="button"
          aria-pressed={isCurrentPeriod}
          onClick={() => handleChange(currentMonth, currentYear)}
          className="btn btn-ghost text-xs"
        >
          Bulan ini
        </button>
      </div>
    </section>
  );
}

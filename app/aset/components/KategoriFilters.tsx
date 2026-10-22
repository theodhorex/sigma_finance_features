"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { MONTH_NAMES } from "@/lib/format";
import ListSearchInput from "@/app/components/list/ListSearchInput";
import { ChevronDownIcon, CloseIcon } from "@/app/components/list/icons";

const YEARS = Array.from({ length: 6 }, (_, i) => 2026 - i);

interface Props {
  month?: number;
  year?: number;
  q: string;
  basePath: string;
  totalFound: number;
}

export default function KategoriFilters({
  month,
  year,
  q,
  basePath,
  totalFound,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function applyFilter(changes: {
    month?: number | null;
    year?: number | null;
    q?: string;
  }) {
    const nextMonth = changes.month !== undefined ? changes.month : month;
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextQ = changes.q !== undefined ? changes.q : q;

    const sp = new URLSearchParams();
    if (nextMonth && nextMonth >= 1 && nextMonth <= 12) {
      sp.set("month", String(nextMonth));
    }
    if (nextYear && nextYear >= 2000) {
      sp.set("year", String(nextYear));
    }
    if (nextQ && nextQ.trim()) {
      sp.set("q", nextQ.trim());
    }

    startTransition(() => {
      const qs = sp.toString();
      router.push(`${basePath}${qs ? `?${qs}` : ""}`, { scroll: false });
    });
  }

  const hasFilter = Boolean(month || year || q);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Filter Bulan */}
        <div className="relative min-w-[130px]">
          <label htmlFor="filter-kategori-bulan" className="sr-only">
            Pilih Bulan
          </label>
          <select
            id="filter-kategori-bulan"
            value={month ?? ""}
            onChange={(e) =>
              applyFilter({
                month: e.target.value ? Number(e.target.value) : null,
              })
            }
            className="field appearance-none cursor-pointer pr-8 text-xs font-medium"
          >
            <option value="">Semua Bulan</option>
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
            <ChevronDownIcon />
          </span>
        </div>

        {/* Filter Tahun */}
        <div className="relative min-w-[110px]">
          <label htmlFor="filter-kategori-tahun" className="sr-only">
            Pilih Tahun
          </label>
          <select
            id="filter-kategori-tahun"
            value={year ?? ""}
            onChange={(e) =>
              applyFilter({
                year: e.target.value ? Number(e.target.value) : null,
              })
            }
            className="field appearance-none cursor-pointer pr-8 text-xs font-medium"
          >
            <option value="">Semua Tahun</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
            <ChevronDownIcon />
          </span>
        </div>

        {/* Pencarian Deskripsi */}
        <ListSearchInput
          id="filter-kategori-q"
          label="Cari transaksi"
          placeholder="Cari deskripsi transaksi..."
          value={q}
          onSearch={(val) => applyFilter({ q: val })}
          minWidth="min-w-[200px] sm:min-w-[260px]"
        />

        {hasFilter && (
          <button
            type="button"
            onClick={() =>
              applyFilter({
                month: null,
                year: null,
                q: "",
              })
            }
            className="btn btn-ghost h-9 gap-1.5 px-3 text-xs text-muted hover:text-fg"
          >
            <CloseIcon />
            <span>Reset</span>
          </button>
        )}
      </div>

      <p className="text-xs text-muted">
        Total <span className="font-semibold text-fg">{totalFound}</span> transaksi
      </p>
    </div>
  );
}

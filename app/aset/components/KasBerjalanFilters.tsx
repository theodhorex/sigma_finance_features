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
  type: string;
  akun: string;
  q: string;
  accounts: string[];
  counts: {
    total: number;
    countMasuk: number;
    countKeluar: number;
    countMutasi: number;
  };
  basePath: string;
}

export default function KasBerjalanFilters({
  month,
  year,
  type,
  akun,
  q,
  accounts,
  counts,
  basePath,
}: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  function applyFilter(changes: {
    month?: number | null;
    year?: number | null;
    type?: string;
    akun?: string;
    q?: string;
  }) {
    const nextMonth = changes.month !== undefined ? changes.month : month;
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextType = changes.type !== undefined ? changes.type : type;
    const nextAkun = changes.akun !== undefined ? changes.akun : akun;
    const nextQ = changes.q !== undefined ? changes.q : q;

    const sp = new URLSearchParams();
    if (nextMonth !== undefined && nextMonth !== null && nextMonth >= 1 && nextMonth <= 12) {
      sp.set("month", String(nextMonth));
    }
    if (nextYear && nextYear >= 2000) {
      sp.set("year", String(nextYear));
    }
    if (nextType && nextType !== "ALL") {
      sp.set("type", nextType);
    }
    if (nextAkun && nextAkun.trim()) {
      sp.set("akun", nextAkun.trim());
    }
    if (nextQ && nextQ.trim()) {
      sp.set("q", nextQ.trim());
    }

    startTransition(() => {
      const qs = sp.toString();
      router.push(`${basePath}${qs ? `?${qs}` : ""}`, { scroll: false });
    });
  }

  const hasFilter = Boolean(
    month !== undefined || year !== undefined || (type && type !== "ALL") || akun || q
  );

  const tabs = [
    { key: "ALL", label: "Semua", count: counts.total },
    { key: "MASUK", label: "Kas Masuk", count: counts.countMasuk, colorCls: "text-ok" },
    { key: "KELUAR", label: "Kas Keluar", count: counts.countKeluar, colorCls: "text-danger" },
    { key: "MUTASI", label: "Mutasi", count: counts.countMutasi, colorCls: "text-warning" },
  ];

  return (
    <div className="space-y-4">
      {/* ── Filter Dropdowns & Search ─────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Filter Bulan */}
          <div className="relative min-w-[130px]">
            <label htmlFor="filter-kas-bulan" className="sr-only">
              Pilih Bulan
            </label>
            <select
              id="filter-kas-bulan"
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
            <label htmlFor="filter-kas-tahun" className="sr-only">
              Pilih Tahun
            </label>
            <select
              id="filter-kas-tahun"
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

          {/* Filter Akun Kas / Bank */}
          {accounts.length > 0 && (
            <div className="relative min-w-[140px] max-w-[200px]">
              <label htmlFor="filter-kas-akun" className="sr-only">
                Pilih Rekening
              </label>
              <select
                id="filter-kas-akun"
                value={akun}
                onChange={(e) => applyFilter({ akun: e.target.value })}
                className="field appearance-none cursor-pointer pr-8 text-xs font-medium truncate"
              >
                <option value="">Semua Akun / Bank</option>
                {accounts.map((acc) => (
                  <option key={acc} value={acc}>
                    {acc}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
                <ChevronDownIcon />
              </span>
            </div>
          )}

          {/* Pencarian */}
          <ListSearchInput
            id="filter-kas-q"
            label="Cari transaksi kas"
            placeholder="Cari transaksi kas / deskripsi..."
            value={q}
            onSearch={(val) => applyFilter({ q: val })}
            suggestUrl="/api/aset/kas-berjalan"
            suggestParams={{
              year: year ?? undefined,
              month: month !== undefined && month !== null ? month - 1 : undefined,
              type: type !== "ALL" ? type : undefined,
              akun: akun || undefined,
            }}
            minWidth="min-w-[200px] sm:min-w-[240px]"
          />

          {hasFilter && (
            <button
              type="button"
              onClick={() =>
                applyFilter({
                  month: null,
                  year: null,
                  type: "ALL",
                  akun: "",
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
          Total <span className="font-semibold text-fg">{counts.total}</span> transaksi kas
        </p>
      </div>

      {/* ── Type Filter Pills ──────────────────────────────────── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Tipe transaksi kas">
        {tabs.map((tab) => {
          const isActive = (type || "ALL") === tab.key;
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => applyFilter({ type: tab.key })}
              className={`flex items-center gap-2 rounded-[var(--radius-ctl)] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? "bg-pill text-pill-fg font-semibold shadow-sm"
                  : "bg-surface-2 text-muted hover:bg-surface hover:text-fg border border-line"
              }`}
            >
              <span className={!isActive && tab.colorCls ? tab.colorCls : ""}>
                {tab.label}
              </span>
              <span
                className={`rounded-md px-1.5 py-0.2 text-[10px] ${
                  isActive
                    ? "bg-black/20 text-pill-fg dark:bg-white/20"
                    : "bg-surface text-muted"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MONTH_NAMES } from "@/lib/format";
import type { LiabilitasOptions } from "@/lib/types/liabilitas";

interface Props {
  mode: "OUTSTANDING" | "ORIGINATION";
  month: number;
  year: number;
  q: string;
  kategori: string;
  status: string;
  options: LiabilitasOptions;
  totalFound: number;
  basePath?: string;
  lockedKategori?: string;
}

const YEARS = Array.from({ length: 6 }, (_, i) => 2026 - i);

function SearchIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="11" cy="11" r="8" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

function CloseIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function ChevronDownIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function DownloadIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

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

  const [prevQ, setPrevQ] = useState(q);
  const [searchVal, setSearchVal] = useState(q);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [openSuggest, setOpenSuggest] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const suggestWrapRef = useRef<HTMLDivElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (prevQ !== q) {
    setPrevQ(q);
    setSearchVal(q);
  }

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (suggestWrapRef.current && !suggestWrapRef.current.contains(e.target as Node)) {
        setOpenSuggest(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function applyFilter(changes: {
    mode?: "OUTSTANDING" | "ORIGINATION";
    month?: number;
    year?: number;
    kategori?: string;
    status?: string;
    q?: string;
  }) {
    const nextMode = changes.mode !== undefined ? changes.mode : mode;
    const nextMonth = changes.month !== undefined ? changes.month : month;
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextKategori = changes.kategori !== undefined ? changes.kategori : (lockedKategori ?? kategori);
    const nextStatus = changes.status !== undefined ? changes.status : status;
    const nextQ = changes.q !== undefined ? changes.q : q;

    const sp = new URLSearchParams();
    if (nextMode !== "OUTSTANDING") sp.set("mode", nextMode);
    sp.set("month", String(nextMonth));
    sp.set("year", String(nextYear));

    // Jika pada rute umum (/liabilitas) dan ada filter kategori
    if (!lockedKategori && nextKategori) {
      sp.set("kategori", nextKategori);
    }
    if (nextStatus) sp.set("status", nextStatus);
    if (nextQ.trim()) sp.set("q", nextQ.trim());

    // Reset pagination to page 1 on filter change
    const targetUrl = `${basePath}?${sp.toString()}`;

    startTransition(() => {
      router.push(targetUrl);
    });
  }

  function handleSearchInput(val: string) {
    setSearchVal(val);
    setHighlightIdx(-1);

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    const trimmed = val.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setOpenSuggest(false);
      if (!trimmed && q) {
        applyFilter({ q: "" });
      }
      return;
    }

    debounceTimer.current = setTimeout(async () => {
      try {
        const sp = new URLSearchParams({
          suggest: "1",
          mode,
          month: String(month),
          year: String(year),
          q: trimmed,
        });
        const activeKategori = lockedKategori || kategori;
        if (activeKategori) sp.set("kategori", activeKategori);
        if (status) sp.set("status", status);

        const res = await fetch(`/api/liabilitas?${sp.toString()}`);
        if (res.ok) {
          const json = await res.json();
          const list: string[] = json.suggestions ?? [];
          setSuggestions(list);
          setOpenSuggest(list.length > 0);
        }
      } catch {
        setSuggestions([]);
        setOpenSuggest(false);
      }
    }, 250);
  }

  function handleSelectSuggestion(val: string) {
    setSearchVal(val);
    setOpenSuggest(false);
    applyFilter({ q: val });
  }

  function handleClearSearch() {
    setSearchVal("");
    setSuggestions([]);
    setOpenSuggest(false);
    applyFilter({ q: "" });
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightIdx >= 0 && suggestions[highlightIdx]) {
        handleSelectSuggestion(suggestions[highlightIdx]);
      } else {
        setOpenSuggest(false);
        applyFilter({ q: searchVal });
      }
    } else if (e.key === "Escape") {
      setOpenSuggest(false);
    }
  }

  const activeKategori = lockedKategori ?? kategori;
  const hasFilter = Boolean((!lockedKategori && kategori) || status || q);

  // Link ekspor CSV dengan filter aktif
  const exportSp = new URLSearchParams({
    mode,
    month: String(month),
    year: String(year),
  });
  if (activeKategori) exportSp.set("kategori", activeKategori);
  if (status) exportSp.set("status", status);
  if (q.trim()) exportSp.set("q", q.trim());
  const exportUrl = `/api/liabilitas/export?${exportSp.toString()}`;

  return (
    <section aria-label="Filter dan Pengaturan Liabilitas" className="card p-4 space-y-3.5">
      {/* Bar Atas: Toggle Mode & Tombol Ekspor CSV */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Toggle Mode: OUTSTANDING vs ORIGINATION */}
        <div className="seg" role="group" aria-label="Mode Tampilan Liabilitas">
          <button
            type="button"
            aria-pressed={mode === "OUTSTANDING"}
            onClick={() => applyFilter({ mode: "OUTSTANDING" })}
            className="seg-item cursor-pointer text-xs font-medium"
          >
            Kewajiban Berjalan (Outstanding)
          </button>
          <button
            type="button"
            aria-pressed={mode === "ORIGINATION"}
            onClick={() => applyFilter({ mode: "ORIGINATION" })}
            className="seg-item cursor-pointer text-xs font-medium"
          >
            Pencatatan Baru (Origination)
          </button>
        </div>

        {/* Tombol Ekspor CSV */}
        <div className="flex items-center gap-2 ml-auto">
          <a
            href={exportUrl}
            download
            className="btn btn-ghost h-9 px-3.5 text-xs text-fg hover:border-warn hover:text-warn flex items-center gap-1.5"
            aria-label="Ekspor daftar liabilitas aktif ke CSV"
          >
            <DownloadIcon className="size-3.5 text-warn" />
            <span>Ekspor CSV</span>
          </a>
        </div>
      </div>

      {/* Bar Bawah: Filter Dropdown & Search */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Pemilih Bulan */}
        <div className="relative min-w-[130px]">
          <label htmlFor="liabilitas-bulan" className="sr-only">
            Pilih Bulan
          </label>
          <select
            id="liabilitas-bulan"
            value={month}
            onChange={(e) => applyFilter({ month: Number(e.target.value) })}
            className="field cursor-pointer pr-8 text-xs font-medium"
          >
            {MONTH_NAMES.map((name, i) => (
              <option key={name} value={i + 1}>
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
          <label htmlFor="liabilitas-tahun" className="sr-only">
            Pilih Tahun
          </label>
          <select
            id="liabilitas-tahun"
            value={year}
            onChange={(e) => applyFilter({ year: Number(e.target.value) })}
            className="field cursor-pointer pr-8 text-xs font-medium"
          >
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
            <ChevronDownIcon />
          </span>
        </div>

        <div className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        {/* Filter Kategori (hanya dropdown jika tidak locked pada slug spesifik) */}
        {!lockedKategori ? (
          <div className="relative min-w-[170px]">
            <label htmlFor="filter-kategori-liabilitas" className="sr-only">
              Filter Kategori
            </label>
            <select
              id="filter-kategori-liabilitas"
              value={kategori}
              onChange={(e) => applyFilter({ kategori: e.target.value })}
              className={`field cursor-pointer pr-8 text-xs ${kategori ? "border-warn text-warn font-semibold" : ""}`}
            >
              <option value="">Semua Kategori</option>
              {options.kategori.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
              <ChevronDownIcon />
            </span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-ctl)] bg-surface-2 border border-line text-xs font-medium text-fg">
            <span className="text-muted">Kategori:</span>
            <span className="font-semibold text-warn">{lockedKategori}</span>
          </div>
        )}

        {/* Filter Status */}
        <div className="relative min-w-[140px]">
          <label htmlFor="filter-status-liabilitas" className="sr-only">
            Filter Status
          </label>
          <select
            id="filter-status-liabilitas"
            value={status}
            onChange={(e) => applyFilter({ status: e.target.value })}
            className={`field cursor-pointer pr-8 text-xs ${status ? "border-info text-info font-semibold" : ""}`}
          >
            <option value="">Semua Status</option>
            <option value="BELUM_LUNAS">Belum Lunas</option>
            <option value="SEBAGIAN">Sebagian</option>
            <option value="LUNAS">Lunas</option>
          </select>
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
            <ChevronDownIcon />
          </span>
        </div>

        {/* Pencarian Kewajiban dengan Auto-Suggest */}
        <div ref={suggestWrapRef} className="relative min-w-[220px] flex-1">
          <label htmlFor="search-liabilitas" className="sr-only">
            Cari liabilitas atau kreditor
          </label>
          <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-3 text-muted">
              <SearchIcon />
            </span>
            <input
              id="search-liabilitas"
              type="search"
              autoComplete="off"
              value={searchVal}
              onChange={(e) => handleSearchInput(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              onFocus={() => suggestions.length > 0 && setOpenSuggest(true)}
              placeholder="Cari kewajiban / kreditor / catatan..."
              className="field pl-9 pr-8 text-xs"
              role="combobox"
              aria-expanded={openSuggest}
              aria-autocomplete="list"
              aria-controls="liabilitas-suggest-list"
            />
            {searchVal && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-2.5 text-muted hover:text-fg focus-visible:outline-none cursor-pointer"
              >
                <CloseIcon />
              </button>
            )}
          </div>

          {openSuggest && suggestions.length > 0 && (
            <ul
              id="liabilitas-suggest-list"
              role="listbox"
              className="absolute top-full left-0 z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-[var(--radius-ctl)] border border-line bg-surface p-1 shadow-lg"
            >
              {suggestions.map((item, idx) => (
                <li
                  key={item}
                  role="option"
                  aria-selected={idx === highlightIdx}
                  onClick={() => handleSelectSuggestion(item)}
                  className={`cursor-pointer rounded-md px-3 py-2 text-xs transition-colors ${
                    idx === highlightIdx
                      ? "bg-surface-2 text-fg font-medium"
                      : "text-muted hover:bg-surface-2 hover:text-fg"
                  }`}
                >
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Reset Filter Button */}
        {hasFilter && (
          <button
            type="button"
            onClick={() =>
              applyFilter({
                kategori: "",
                status: "",
                q: "",
              })
            }
            className="btn btn-ghost h-9 border-bad/30 text-xs text-bad hover:bg-bad/10 hover:text-bad cursor-pointer"
          >
            <CloseIcon /> Reset Filter
          </button>
        )}

        {/* Counter Info */}
        <div className="ml-auto text-xs text-muted">
          <span>{totalFound} kewajiban ditemukan</span>
        </div>
      </div>
    </section>
  );
}

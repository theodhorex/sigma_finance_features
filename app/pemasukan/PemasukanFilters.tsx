"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MONTH_NAMES } from "@/lib/format";
import type { PemasukanOptions } from "@/lib/types/pemasukan";

interface Props {
  month: number;
  year: number;
  q: string;
  liniBisnis: string;
  akunTujuan: string;
  mataUang: string;
  options: PemasukanOptions;
  totalFound: number;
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

export default function PemasukanFilters({
  month,
  year,
  q,
  liniBisnis,
  akunTujuan,
  mataUang,
  options,
  totalFound,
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

  // Sinkronkan prop `q` ke input saat render jika prop berubah dari luar
  if (prevQ !== q) {
    setPrevQ(q);
    setSearchVal(q);
  }

  // Klik di luar menutup saran pencarian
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
    month?: number;
    year?: number;
    liniBisnis?: string;
    akunTujuan?: string;
    mataUang?: string;
    q?: string;
  }) {
    const nextMonth = changes.month !== undefined ? changes.month : month;
    const nextYear = changes.year !== undefined ? changes.year : year;
    const nextLini = changes.liniBisnis !== undefined ? changes.liniBisnis : liniBisnis;
    const nextAkun = changes.akunTujuan !== undefined ? changes.akunTujuan : akunTujuan;
    const nextMataUang = changes.mataUang !== undefined ? changes.mataUang : mataUang;
    const nextQ = changes.q !== undefined ? changes.q : q;

    const sp = new URLSearchParams();
    sp.set("month", String(nextMonth));
    sp.set("year", String(nextYear));
    if (nextLini) sp.set("liniBisnis", nextLini);
    if (nextAkun) sp.set("akunTujuan", nextAkun);
    if (nextMataUang) sp.set("mataUang", nextMataUang);
    if (nextQ.trim()) sp.set("q", nextQ.trim());

    startTransition(() => {
      router.push(`/pemasukan?${sp.toString()}`);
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
          month: String(month),
          year: String(year),
          q: trimmed,
        });
        if (liniBisnis) sp.set("liniBisnis", liniBisnis);
        if (akunTujuan) sp.set("akunTujuan", akunTujuan);
        if (mataUang) sp.set("mataUang", mataUang);

        const res = await fetch(`/api/pemasukan?${sp.toString()}`);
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

  const hasFilter = Boolean(liniBisnis || akunTujuan || mataUang || q);

  return (
    <section aria-label="Filter Pemasukan" className="card p-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* Pemilih Bulan */}
        <div className="relative min-w-[130px]">
          <label htmlFor="pemasukan-bulan" className="sr-only">
            Pilih Bulan
          </label>
          <select
            id="pemasukan-bulan"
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
          <label htmlFor="pemasukan-tahun" className="sr-only">
            Pilih Tahun
          </label>
          <select
            id="pemasukan-tahun"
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

        {/* Filter Lini Bisnis */}
        <div className="relative min-w-[160px]">
          <label htmlFor="filter-lini-bisnis" className="sr-only">
            Filter Lini Bisnis
          </label>
          <select
            id="filter-lini-bisnis"
            value={liniBisnis}
            onChange={(e) => applyFilter({ liniBisnis: e.target.value })}
            className={`field cursor-pointer pr-8 text-xs ${liniBisnis ? "border-ok text-ok font-semibold" : ""}`}
          >
            <option value="">Semua Lini Bisnis</option>
            {options.liniBisnis.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
            <ChevronDownIcon />
          </span>
        </div>

        {/* Filter Akun Tujuan */}
        <div className="relative min-w-[150px]">
          <label htmlFor="filter-akun-tujuan" className="sr-only">
            Filter Akun Tujuan
          </label>
          <select
            id="filter-akun-tujuan"
            value={akunTujuan}
            onChange={(e) => applyFilter({ akunTujuan: e.target.value })}
            className={`field cursor-pointer pr-8 text-xs ${akunTujuan ? "border-info text-info font-semibold" : ""}`}
          >
            <option value="">Semua Akun Tujuan</option>
            {options.akunTujuan.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
            <ChevronDownIcon />
          </span>
        </div>

        {/* Filter Mata Uang */}
        <div className="relative min-w-[130px]">
          <label htmlFor="filter-mata-uang" className="sr-only">
            Filter Mata Uang
          </label>
          <select
            id="filter-mata-uang"
            value={mataUang}
            onChange={(e) => applyFilter({ mataUang: e.target.value })}
            className={`field cursor-pointer pr-8 text-xs ${mataUang ? "border-warn text-warn font-semibold" : ""}`}
          >
            <option value="">Semua Mata Uang</option>
            {options.mataUang.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted">
            <ChevronDownIcon />
          </span>
        </div>

        {/* Pencarian Keterangan dengan Auto-Suggest */}
        <div ref={suggestWrapRef} className="relative min-w-[220px] flex-1">
          <label htmlFor="search-keterangan" className="sr-only">
            Cari transaksi keterangan
          </label>
          <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-3 text-muted">
              <SearchIcon />
            </span>
            <input
              id="search-keterangan"
              type="search"
              autoComplete="off"
              value={searchVal}
              onChange={(e) => handleSearchInput(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              onFocus={() => suggestions.length > 0 && setOpenSuggest(true)}
              placeholder="Cari keterangan..."
              className="field pl-9 pr-8 text-xs"
              role="combobox"
              aria-expanded={openSuggest}
              aria-autocomplete="list"
              aria-controls="pemasukan-suggest-list"
            />
            {searchVal && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-2.5 text-muted hover:text-fg focus-visible:outline-none"
              >
                <CloseIcon />
              </button>
            )}
          </div>

          {openSuggest && suggestions.length > 0 && (
            <ul
              id="pemasukan-suggest-list"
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

        {/* Tombol Hapus / Reset Filter */}
        {hasFilter && (
          <button
            type="button"
            onClick={() =>
              applyFilter({
                liniBisnis: "",
                akunTujuan: "",
                mataUang: "",
                q: "",
              })
            }
            className="btn btn-ghost h-9 border-bad/30 text-xs text-bad hover:bg-bad/10 hover:text-bad"
          >
            <CloseIcon /> Reset Filter
          </button>
        )}

        {/* Info Jumlah Hasil */}
        <div className="ml-auto text-xs text-muted">
          <span>{totalFound} transaksi ditemukan</span>
        </div>
      </div>
    </section>
  );
}

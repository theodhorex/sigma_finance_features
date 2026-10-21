// Komponen bidang pencarian teks dengan penundaan pemanggilan dan tombol hapus.

"use client";

import React, { useState, useEffect, useRef, useId } from "react";

export interface SearchInputProperties {
  defaultValue?: string;
  placeholder?: string;
  accessibleLabel: string;
  debounceMilliseconds?: number;
  onSearchChange: (query: string) => void;
  id?: string;
  className?: string;
  clearButtonLabel?: string;
}

function SearchIcon() {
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
        d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="size-4"
      aria-hidden="true"
    >
      <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
    </svg>
  );
}

export function SearchInput({
  defaultValue = "",
  placeholder = "Cari...",
  accessibleLabel,
  debounceMilliseconds = 300,
  onSearchChange,
  id,
  className = "",
  clearButtonLabel = "Hapus pencarian",
}: SearchInputProperties) {
  const generatedId = useId();
  const inputId = id ?? `search-input-${generatedId}`;
  const [query, setQuery] = useState(defaultValue);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstRender = useRef(true);

  // Sinkronisasi jika defaultValue dari luar berubah
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setQuery(defaultValue);
  }, [defaultValue]);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, []);

  function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const nextValue = event.target.value;
    setQuery(nextValue);

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    debounceTimer.current = setTimeout(() => {
      onSearchChange(nextValue);
    }, debounceMilliseconds);
  }

  function handleClear() {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    setQuery("");
    onSearchChange("");
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      onSearchChange(query);
    } else if (event.key === "Escape") {
      event.preventDefault();
      handleClear();
    }
  }

  return (
    <div className={`relative flex-1 ${className}`}>
      <label htmlFor={inputId} className="sr-only">
        {accessibleLabel}
      </label>
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 text-muted">
          <SearchIcon />
        </span>
        <input
          id={inputId}
          type="search"
          autoComplete="off"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={accessibleLabel}
          className="field pl-9 pr-8 text-xs"
        />
        {query ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label={clearButtonLabel}
            className="absolute right-2.5 inline-flex items-center justify-center text-muted hover:text-fg focus-visible:outline-none"
          >
            <ClearIcon />
          </button>
        ) : null}
      </div>
    </div>
  );
}

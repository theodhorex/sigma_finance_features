"use client";

import React, { useEffect, useRef, useState } from "react";
import { SearchIcon, CloseIcon } from "./icons";

export interface ListSearchInputProps {
  id?: string;
  label?: string;
  placeholder?: string;
  value: string;
  onSearch: (value: string) => void;
  suggestUrl?: string;
  suggestParams?: Record<string, string | number | undefined | null>;
  listboxId?: string;
  minWidth?: string;
}

export default function ListSearchInput({
  id = "search-input",
  label = "Cari",
  placeholder = "Cari...",
  value,
  onSearch,
  suggestUrl,
  suggestParams = {},
  listboxId = "search-suggest-list",
  minWidth = "min-w-[220px]",
}: ListSearchInputProps) {
  const [prevVal, setPrevVal] = useState(value);
  const [searchVal, setSearchVal] = useState(value);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [openSuggest, setOpenSuggest] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const suggestWrapRef = useRef<HTMLDivElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (prevVal !== value) {
    setPrevVal(value);
    setSearchVal(value);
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

  function handleSearchInput(val: string) {
    setSearchVal(val);
    setHighlightIdx(-1);

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    const trimmed = val.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setOpenSuggest(false);
      if (!trimmed && value) {
        onSearch("");
      }
      return;
    }

    if (!suggestUrl) return;

    debounceTimer.current = setTimeout(async () => {
      try {
        const sp = new URLSearchParams({
          suggest: "1",
          q: trimmed,
        });
        for (const [k, v] of Object.entries(suggestParams)) {
          if (v !== undefined && v !== null && v !== "") {
            sp.set(k, String(v));
          }
        }

        const res = await fetch(`${suggestUrl}?${sp.toString()}`);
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
    onSearch(val);
  }

  function handleClearSearch() {
    setSearchVal("");
    setSuggestions([]);
    setOpenSuggest(false);
    onSearch("");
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
        onSearch(searchVal);
      }
    } else if (e.key === "Escape") {
      setOpenSuggest(false);
    }
  }

  return (
    <div ref={suggestWrapRef} className={`relative flex-1 ${minWidth}`}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3 text-muted">
          <SearchIcon />
        </span>
        <input
          id={id}
          type="search"
          autoComplete="off"
          value={searchVal}
          onChange={(e) => handleSearchInput(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          onFocus={() => suggestions.length > 0 && setOpenSuggest(true)}
          placeholder={placeholder}
          className="field pl-9 pr-8 text-xs"
          role="combobox"
          aria-expanded={openSuggest}
          aria-autocomplete="list"
          aria-controls={listboxId}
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
          id={listboxId}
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
  );
}

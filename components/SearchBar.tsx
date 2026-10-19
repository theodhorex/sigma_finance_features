"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { useResetOnChange } from "@/lib/useResetOnChange";

interface Props {
  /** URL prefix untuk fetch suggest, cth: "/api/detail/pemasukan" */
  suggestUrl: string;
  /** Extra params yang ikut di suggest URL (year, month, dll) */
  extraParams?: Record<string, string>;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
  accentColor?: string; // tailwind color name, e.g. "emerald"
}

export default function SearchBar({
  suggestUrl,
  extraParams = {},
  placeholder = "Cari transaksi...",
  value,
  onChange,
  accentColor = "blue",
}: Props) {
  const [inputVal,    setInputVal]    = useState(value);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open,        setOpen]        = useState(false);
  const [loading,     setLoading]     = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const extraParamsKey = useMemo(() => JSON.stringify(extraParams), [extraParams]);

  // Sync eksternal value → input (dijalankan saat render, bukan efek — hindari cascading render)
  useResetOnChange([value], () => setInputVal(value));

  // Klik di luar → tutup dropdown
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const fetchSuggestions = useCallback(async (q: string) => {
    if (!q || q.length < 2) { setSuggestions([]); setOpen(false); return; }
    setLoading(true);
    try {
      const params = new URLSearchParams({ ...extraParams, q, suggest: "1" });
      const res = await fetch(`${suggestUrl}?${params}`);
      if (res.ok) {
        const d = await res.json();
        setSuggestions(d.suggestions ?? []);
        setOpen((d.suggestions ?? []).length > 0);
      }
    } finally {
      setLoading(false);
    }
    // extraParamsKey (JSON string) adalah representasi stabil dari extraParams, dipakai
    // sebagai dependency supaya callback tidak dibuat ulang tiap render karena object literal baru.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestUrl, extraParamsKey]);

  function handleInput(v: string) {
    setInputVal(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!v) {
      onChange("");
      setSuggestions([]);
      setOpen(false);
      return;
    }
    debounceRef.current = setTimeout(() => fetchSuggestions(v), 300);
  }

  function handleSelect(s: string) {
    setInputVal(s);
    onChange(s);
    setSuggestions([]);
    setOpen(false);
  }

  function handleClear() {
    setInputVal("");
    onChange("");
    setSuggestions([]);
    setOpen(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      onChange(inputVal);
      setOpen(false);
    }
    if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const ringColor = value ? `ring-1 ring-${accentColor}-500 border-${accentColor}-500` : "border-[#1e293b]";

  return (
    <div ref={containerRef} className="relative">
      {/* Input */}
      <div className={`flex items-center gap-2 bg-[#0b1016] border ${ringColor} rounded-lg px-3 py-2 transition-all`}>
        {loading
          ? <Loader2 className="w-3.5 h-3.5 text-gray-500 animate-spin shrink-0" />
          : <Search className="w-3.5 h-3.5 text-gray-500 shrink-0" />
        }
        <input
          type="text"
          value={inputVal}
          onChange={(e) => handleInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder={placeholder}
          className="bg-transparent text-gray-300 text-xs w-48 focus:outline-none placeholder-gray-600"
        />
        {inputVal && (
          <button onClick={handleClear} className="text-gray-600 hover:text-white transition-colors shrink-0">
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Suggestions dropdown */}
      {open && suggestions.length > 0 && (
        <div className="absolute top-full left-0 mt-1 w-full min-w-[260px] bg-[#111823] border border-[#2d3b50] rounded-xl shadow-2xl overflow-hidden z-50">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onMouseDown={(e) => { e.preventDefault(); handleSelect(s); }}
              className="w-full text-left px-4 py-2.5 text-xs text-gray-300 hover:bg-[#1a222f] hover:text-white transition-colors flex items-center gap-2"
            >
              <Search className="w-3 h-3 text-gray-600 shrink-0" />
              <span className="truncate">{s}</span>
            </button>
          ))}
          <div className="px-4 py-1.5 border-t border-[#1e293b]">
            <button
              onMouseDown={(e) => { e.preventDefault(); onChange(inputVal); setOpen(false); }}
              className={`text-[10px] text-${accentColor}-400 hover:underline`}
            >
              Cari &quot;{inputVal}&quot; →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Ikon from "@/components/ui/Ikon";

/**
 * Jendela pop up sederhana: Esc atau klik latar menutupnya.
 * Dirender lewat portal ke <body> supaya tidak mewarisi gaya tempat pemanggilnya (mis. teks rata kanan di sel tabel).
 */
export default function Modal({ judul, onTutup, children, lebar = "max-w-2xl" }: { judul: string; onTutup: () => void; children: ReactNode; lebar?: string }) {
  useEffect(() => {
    const tutupEsc = (e: KeyboardEvent) => { if (e.key === "Escape") onTutup(); };
    document.addEventListener("keydown", tutupEsc);
    return () => document.removeEventListener("keydown", tutupEsc);
  }, [onTutup]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 text-left text-ink sm:p-8" onMouseDown={(e) => { if (e.target === e.currentTarget) onTutup(); }}>
      <div role="dialog" aria-modal="true" aria-label={judul} className={`w-full ${lebar} rounded-card bg-surface shadow-card`}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-[17px] font-bold tracking-[-0.01em]">{judul}</h2>
          <button className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft hover:bg-canvas hover:text-ink" onClick={onTutup} aria-label="Tutup"><Ikon nama="silang" className="h-4 w-4" /></button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

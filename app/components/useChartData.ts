"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChartResponse, Entity } from "@/lib/types/dashboard";
import { onChartRefreshSignal, startAutoRefresh } from "@/lib/chart-refresh";

export type Mode = "monthly" | "yearly";

async function fetchChart(mode: Mode, month: number, year: number, entity: Entity, signal: AbortSignal): Promise<ChartResponse> {
  const q = new URLSearchParams({ mode, year: String(year), month: String(month), entity });
  // Browser merevalidasi otomatis dengan If-None-Match (server: Cache-Control private, no-cache).
  const res = await fetch(`/api/dashboard/chart?${q}`, { signal });
  if (!res.ok) throw new Error(`Gagal memuat grafik (${res.status})`);
  return (await res.json()) as ChartResponse;
}

const keyOf = (mode: Mode, month: number, year: number) => `${mode}|${year}|${mode === "yearly" ? 0 : month}`;

/**
 * Data grafik yang tersegarkan sendiri: polling (berhenti saat tab tersembunyi), refetch saat tab/fokus/online
 * kembali, dan saat ada sinyal upload. Data lama dipertahankan selama refetch/gagal; request lama dibatalkan
 * dan respons usang diabaikan.
 */
export function useChartData(initial: ChartResponse, entity: Entity, mode: Mode, month: number, year: number) {
  const key = keyOf(mode, month, year);
  const [state, setState] = useState<{ key: string; res: ChartResponse; at: Date | null }>({ key, res: initial, at: null });
  const [error, setError] = useState<string | null>(null);
  const ctl = useRef<AbortController | null>(null);
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    const id = ++seq.current;
    try {
      const res = await fetchChart(mode, month, year, entity, c.signal);
      if (id !== seq.current) return; // usang
      setState((prev) =>
        prev.key === key && JSON.stringify(prev.res) === JSON.stringify(res)
          ? { ...prev, at: new Date() } // tidak berubah: pertahankan referensi data, tanpa render ulang grafik
          : { key, res, at: new Date() });
      setError(null);
    } catch (e) {
      if (c.signal.aborted || id !== seq.current) return;
      setError(e instanceof Error ? e.message : "Gagal memperbarui grafik");
    }
  }, [mode, month, year, entity, key]);

  useEffect(() => {
    // immediate: ambil data segera saat mount/perubahan filter (efek ini dijalankan ulang bila refresh berubah)
    const stopPoll = startAutoRefresh(() => void refresh(), { immediate: true });
    const stopSignal = onChartRefreshSignal(() => void refresh());
    return () => {
      stopPoll();
      stopSignal();
      ctl.current?.abort();
    };
  }, [refresh]);

  return { data: state.res, updatedAt: state.at, error, loading: state.key !== key };
}

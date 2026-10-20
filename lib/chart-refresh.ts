// Penyegaran grafik "realtime" ala polling: aman dipakai di klien (tanpa dependensi server).

/** Interval polling default (ms). Ubah di sini. */
export const CHART_POLL_MS = 30_000;
/** Jarak minimum antar-refresh yang dipicu event (ms) agar visibilitychange+focus tidak dobel. */
export const EVENT_REFRESH_MIN_GAP_MS = 1_000;

interface Target {
  addEventListener(type: string, cb: () => void): void;
  removeEventListener(type: string, cb: () => void): void;
}
export interface RefreshDocument extends Target { visibilityState: string }

/**
 * Jalankan `refresh` tiap `intervalMs` selama tab terlihat; berhenti saat tersembunyi;
 * refresh langsung saat tab terlihat lagi, jendela fokus, atau koneksi online lagi.
 * `immediate`: jalankan sekali segera saat dimulai. Mengembalikan fungsi pembersih.
 */
export function startAutoRefresh(
  refresh: () => void,
  opts: { intervalMs?: number; immediate?: boolean; doc?: RefreshDocument; win?: Target } = {},
): () => void {
  const intervalMs = opts.intervalMs ?? CHART_POLL_MS;
  const doc = opts.doc ?? document;
  const win = opts.win ?? window;
  let timer: ReturnType<typeof setInterval> | undefined;
  let last = Number.NEGATIVE_INFINITY;

  const run = () => { last = Date.now(); refresh(); };
  const stop = () => { if (timer !== undefined) { clearInterval(timer); timer = undefined; } };
  const start = () => { stop(); timer = setInterval(run, intervalMs); };
  const visible = () => doc.visibilityState === "visible";

  const onEvent = () => {
    if (!visible()) return;
    start(); // interval dihitung ulang dari sekarang
    if (Date.now() - last >= EVENT_REFRESH_MIN_GAP_MS) run();
  };
  const onVisibility = () => (visible() ? onEvent() : stop());

  if (opts.immediate) run();
  if (visible()) start();
  doc.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("focus", onEvent);
  win.addEventListener("online", onEvent);
  return () => {
    stop();
    doc.removeEventListener("visibilitychange", onVisibility);
    win.removeEventListener("focus", onEvent);
    win.removeEventListener("online", onEvent);
  };
}

// ---- sinyal "ada data baru" (mis. setelah upload sukses) ----
const CHANNEL = "sigma-chart-refresh";
const EVENT = "sigma:chart-refresh";
const STORAGE_KEY = "sigma:chart-refresh-at";

/** Beri tahu semua kartu grafik (tab ini maupun tab lain) agar segera menyegarkan data. */
export function notifyChartRefresh(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(EVENT));
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(CHANNEL);
      bc.postMessage("refresh");
      bc.close();
    } else {
      localStorage.setItem(STORAGE_KEY, String(Date.now())); // memicu event 'storage' di tab lain
    }
  } catch { /* penyimpanan/channel diblokir: polling tetap menyegarkan */ }
}

/** Dengarkan sinyal dari `notifyChartRefresh`. Mengembalikan fungsi pembersih. */
export function onChartRefreshSignal(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY) cb(); };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL) : null;
  if (bc) bc.onmessage = () => cb();
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
    bc?.close();
  };
}

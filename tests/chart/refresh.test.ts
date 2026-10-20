import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CHART_POLL_MS, startAutoRefresh, type RefreshDocument } from "@/lib/chart-refresh";

function fakeTarget() {
  const m = new Map<string, Set<() => void>>();
  return {
    addEventListener: (t: string, cb: () => void) => { (m.get(t) ?? m.set(t, new Set()).get(t)!).add(cb); },
    removeEventListener: (t: string, cb: () => void) => { m.get(t)?.delete(cb); },
    emit: (t: string) => m.get(t)?.forEach((cb) => cb()),
    count: (t: string) => m.get(t)?.size ?? 0,
  };
}
function setup(visibility = "visible") {
  const doc = Object.assign(fakeTarget(), { visibilityState: visibility }) as RefreshDocument & ReturnType<typeof fakeTarget>;
  const win = fakeTarget();
  const refresh = vi.fn();
  const stop = startAutoRefresh(refresh, { doc, win });
  return { doc, win, refresh, stop };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("startAutoRefresh", () => {
  it("polling default 30 detik saat tab terlihat", () => {
    const { refresh } = setup();
    expect(CHART_POLL_MS).toBe(30_000);
    vi.advanceTimersByTime(29_999);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it("immediate menjalankan sekali segera lalu tetap polling", () => {
    const doc = Object.assign(fakeTarget(), { visibilityState: "visible" }) as RefreshDocument;
    const refresh = vi.fn();
    startAutoRefresh(refresh, { doc, win: fakeTarget(), immediate: true });
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(30_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("berhenti saat tab tersembunyi dan tidak memulai bila awalnya tersembunyi", () => {
    const hidden = setup("hidden");
    vi.advanceTimersByTime(120_000);
    expect(hidden.refresh).not.toHaveBeenCalled();

    const { doc, refresh } = setup();
    doc.visibilityState = "hidden";
    doc.emit("visibilitychange");
    vi.advanceTimersByTime(120_000);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refetch langsung saat tab kembali terlihat lalu lanjut polling", () => {
    const { doc, refresh } = setup();
    doc.visibilityState = "hidden"; doc.emit("visibilitychange");
    vi.advanceTimersByTime(90_000);
    doc.visibilityState = "visible"; doc.emit("visibilitychange");
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(30_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("refetch saat fokus dan online; event beruntun tidak dobel", () => {
    const { win, doc, refresh } = setup();
    vi.advanceTimersByTime(5_000);
    win.emit("online");
    expect(refresh).toHaveBeenCalledTimes(1);
    doc.emit("visibilitychange"); win.emit("focus"); // dalam jeda minimum
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2_000);
    win.emit("focus");
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("event diabaikan saat tersembunyi", () => {
    const { win, doc, refresh } = setup();
    doc.visibilityState = "hidden";
    win.emit("focus"); win.emit("online");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("pembersih menghentikan timer dan melepas listener", () => {
    const { doc, win, refresh, stop } = setup();
    stop();
    vi.advanceTimersByTime(100_000);
    expect(refresh).not.toHaveBeenCalled();
    expect(doc.count("visibilitychange")).toBe(0);
    expect(win.count("focus")).toBe(0);
    expect(win.count("online")).toBe(0);
  });
});

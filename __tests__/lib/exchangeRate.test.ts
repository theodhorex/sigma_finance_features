import { describe, it, expect, vi, beforeEach } from "vitest";

const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("getExchangeRate", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.resetModules();
  });

  it("mengembalikan 1 jika mata uang asal dan tujuan sama", async () => {
    const { getExchangeRate } = await import("@/lib/exchangeRate");
    const rate = await getExchangeRate("IDR", "IDR");
    expect(rate).toBe(1);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("mengembalikan rate dari API jika request berhasil", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ rates: { IDR: 16250 } }),
    });
    const { getExchangeRate } = await import("@/lib/exchangeRate");
    const rate = await getExchangeRate("USD", "IDR");
    expect(rate).toBe(16250);
  });

  it("mengembalikan fallback 15500 jika API gagal (non-200)", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false });
    const { getExchangeRate } = await import("@/lib/exchangeRate");
    const rate = await getExchangeRate("USD", "IDR");
    expect(rate).toBe(15500);
  });

  it("mengembalikan fallback 15500 jika koneksi jaringan error", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Connection timeout"));
    const { getExchangeRate } = await import("@/lib/exchangeRate");
    const rate = await getExchangeRate("USD", "IDR");
    expect(rate).toBe(15500);
  });
});

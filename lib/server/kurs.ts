// Kurs USD -> IDR. Urutan: env USD_IDR_RATE (tetap, untuk uji/produksi terkontrol) -> API publik (timeout 3 dtk,
// di-memo 1 jam per proses) -> fallback 15500 (sama seperti aplikasi lama).
const FALLBACK = 15500;
let memo: { rate: number; at: number } | null = null;

export async function getUsdIdrRate(): Promise<number> {
  const fixed = Number(process.env.USD_IDR_RATE);
  if (Number.isFinite(fixed) && fixed > 0) return fixed;
  if (memo && Date.now() - memo.at < 3_600_000) return memo.rate;
  try {
    const res = await fetch("https://api.exchangerate-api.com/v4/latest/USD", { signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { rates?: Record<string, number> };
    const rate = data.rates?.IDR;
    if (typeof rate === "number" && rate > 0) {
      memo = { rate, at: Date.now() };
      return rate;
    }
  } catch {
    /* jatuh ke fallback */
  }
  memo = { rate: FALLBACK, at: Date.now() - 3_000_000 }; // coba lagi dalam ~10 menit
  return FALLBACK;
}

/** Konversi nominal ke IDR. Mata uang selain IDR/USD dianggap IDR (sama seperti aplikasi lama). */
export function toIdr(amount: number, mataUang: string, usdRate: number): number {
  return mataUang.trim().toUpperCase() === "USD" ? amount * usdRate : amount;
}

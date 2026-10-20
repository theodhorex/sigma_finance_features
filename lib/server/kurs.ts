// Kurs USD -> IDR dikunci (tetap) agar angka laporan tidak bergeser tiap hari dan hasilnya bisa dilacak.
// Bisa diganti lewat env USD_IDR_RATE. Tidak ada pemanggilan API kurs publik.
export const USD_IDR_RATE = 15500;

export async function getUsdIdrRate(): Promise<number> {
  const fixed = Number(process.env.USD_IDR_RATE);
  return Number.isFinite(fixed) && fixed > 0 ? fixed : USD_IDR_RATE;
}

/** Konversi nominal ke IDR. Mata uang selain IDR/USD dianggap IDR (sama seperti aplikasi lama). */
export function toIdr(amount: number, mataUang: string, usdRate: number): number {
  return mataUang.trim().toUpperCase() === "USD" ? amount * usdRate : amount;
}

export async function getExchangeRate(from: string = "USD", to: string = "IDR"): Promise<number> {
  if (from.toUpperCase() === to.toUpperCase()) return 1;
  
  try {
    // Menggunakan API publik dengan cache 1 jam (3600 detik) dari Next.js
    const res = await fetch(`https://api.exchangerate-api.com/v4/latest/${from.toUpperCase()}`, {
      next: { revalidate: 3600 }
    });
    
    if (!res.ok) throw new Error("Gagal fetch rate");
    
    const data = await res.json();
    return data.rates[to.toUpperCase()] || 15500; // Fallback jika tidak ada rate
  } catch (e) {
    console.error("Exchange rate fetch error:", e);
    return 15500; // Fallback aman
  }
}

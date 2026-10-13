import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getExchangeRate } from "@/lib/exchangeRate";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const mode = searchParams.get("mode") ?? "monthly"; // "monthly" | "yearly"
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));

  // F-09: Validasi range month (0-11)
  if (month < 0 || month > 11) {
    return NextResponse.json(
      { error: "Parameter month harus antara 0 (Januari) dan 11 (Desember)." },
      { status: 400 }
    );
  }

  const usdRate = await getExchangeRate("USD", "IDR");

  if (mode === "monthly") {
    // Harian dalam 1 bulan
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);

    const [pemasukanRows, pengeluaranRows] = await Promise.all([
      prisma.pemasukan.findMany({
        select: { tanggal: true, diterima: true, mataUang: true },
        where: { tanggal: { gte: start, lte: end } },
      }),
      prisma.pengeluaran.findMany({
        select: { tanggal: true, nominal: true },
        where: { tanggal: { gte: start, lte: end } },
      }),
    ]);

    // Agregasi per tanggal
    const dayMap: Record<string, { pemasukan: number; pengeluaran: number }> = {};
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let d = 1; d <= daysInMonth; d++) {
      const key = String(d).padStart(2, "0");
      dayMap[key] = { pemasukan: 0, pengeluaran: 0 };
    }

    // F-03: Normalisasi USD ke IDR
    for (const r of pemasukanRows) {
      const d = new Date(r.tanggal).getDate().toString().padStart(2, "0");
      if (dayMap[d]) {
        const rate = (r.mataUang ?? "IDR").toUpperCase() === "USD" ? usdRate : 1;
        dayMap[d].pemasukan += Number(r.diterima) * rate;
      }
    }
    for (const r of pengeluaranRows) {
      const d = new Date(r.tanggal).getDate().toString().padStart(2, "0");
      if (dayMap[d]) dayMap[d].pengeluaran += Number(r.nominal);
    }

    return NextResponse.json(
      Object.entries(dayMap).map(([day, val]) => ({
        label: `${day}`,
        pemasukan: Math.round(val.pemasukan),
        pengeluaran: Math.round(val.pengeluaran),
        net: Math.round(val.pemasukan - val.pengeluaran),
      }))
    );
  }

  // F-13: mode === "yearly" — jalankan 12 bulan secara PARALEL dengan Promise.all
  const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];

  const results = await Promise.all(
    Array.from({ length: 12 }, async (_, m) => {
      const start = new Date(year, m, 1);
      const end = new Date(year, m + 1, 0, 23, 59, 59, 999);
      const range = { gte: start, lte: end };

      const [pRows, eAgg] = await Promise.all([
        prisma.pemasukan.findMany({
          select: { diterima: true, mataUang: true },
          where: { tanggal: range },
        }),
        prisma.pengeluaran.aggregate({
          _sum: { nominal: true },
          where: { tanggal: range },
        }),
      ]);

      // F-03: Konversi USD ke IDR pada agregasi tahunan
      const pemasukan = pRows.reduce((sum, r) => {
        const rate = (r.mataUang ?? "IDR").toUpperCase() === "USD" ? usdRate : 1;
        return sum + Number(r.diterima) * rate;
      }, 0);
      const pengeluaran = Number(eAgg._sum.nominal ?? 0);

      return {
        label: BULAN[m],
        pemasukan: Math.round(pemasukan),
        pengeluaran: Math.round(pengeluaran),
        net: Math.round(pemasukan - pengeluaran),
      };
    })
  );

  return NextResponse.json(results);
}

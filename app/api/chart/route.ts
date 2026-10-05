import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const mode = searchParams.get("mode") ?? "monthly"; // "monthly" | "yearly"
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));

  if (mode === "monthly") {
    // Harian dalam 1 bulan
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);

    const [pemasukanRows, pengeluaranRows] = await Promise.all([
      prisma.pemasukan.findMany({
        select: { tanggal: true, diterima: true },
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

    for (const r of pemasukanRows) {
      const d = new Date(r.tanggal).getDate().toString().padStart(2, "0");
      if (dayMap[d]) dayMap[d].pemasukan += Number(r.diterima);
    }
    for (const r of pengeluaranRows) {
      const d = new Date(r.tanggal).getDate().toString().padStart(2, "0");
      if (dayMap[d]) dayMap[d].pengeluaran += Number(r.nominal);
    }

    return NextResponse.json(
      Object.entries(dayMap).map(([day, val]) => ({
        label: `${day}`,
        pemasukan: val.pemasukan,
        pengeluaran: val.pengeluaran,
        net: val.pemasukan - val.pengeluaran,
      }))
    );
  }

  // mode === "yearly" — per bulan dalam 1 tahun
  const BULAN = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agt","Sep","Okt","Nov","Des"];
  const results = [];

  for (let m = 0; m < 12; m++) {
    const start = new Date(year, m, 1);
    const end = new Date(year, m + 1, 0, 23, 59, 59, 999);
    const range = { gte: start, lte: end };

    const [pAgg, eAgg] = await Promise.all([
      prisma.pemasukan.aggregate({ _sum: { diterima: true }, where: { tanggal: range } }),
      prisma.pengeluaran.aggregate({ _sum: { nominal: true }, where: { tanggal: range } }),
    ]);

    const pemasukan = Number(pAgg._sum.diterima ?? 0);
    const pengeluaran = Number(eAgg._sum.nominal ?? 0);
    results.push({ label: BULAN[m], pemasukan, pengeluaran, net: pemasukan - pengeluaran });
  }

  return NextResponse.json(results);
}

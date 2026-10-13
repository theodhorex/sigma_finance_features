import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calcNilaiBuku } from "@/lib/depresiasi";
import { getExchangeRate } from "@/lib/exchangeRate";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));

  // F-09: Validasi range month (0-11)
  if (month < 0 || month > 11) {
    return NextResponse.json(
      { error: "Parameter month harus antara 0 (Januari) dan 11 (Desember)." },
      { status: 400 }
    );
  }

  const range = {
    gte: new Date(year, month, 1),
    lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
  };

  const [pendapatanRows, bebanRows, allAset, activeLiabilitas, usdRate] = await Promise.all([
    prisma.pemasukan.groupBy({ by: ["liniBisnis"], _sum: { diterima: true }, _count: { id: true }, where: { tanggal: range }, orderBy: { _sum: { diterima: "desc" } } }),
    prisma.pengeluaran.groupBy({ by: ["kategori"], _sum: { nominal: true }, _count: { id: true }, where: { tanggal: range }, orderBy: { _sum: { nominal: "desc" } } }),
    prisma.aset.findMany({ select: { hargaBeli: true, nilaiResidu: true, umurEkonomisThn: true, tahunPembelian: true } }),
    prisma.liabilitas.findMany({
      where: { tanggal: { lte: range.lte }, sisa: { gt: 0 } },
      orderBy: [{ kategori: "asc" }, { sisa: "desc" }],
    }),
    getExchangeRate("USD", "IDR"),
  ]);

  const totalPendapatan = pendapatanRows.reduce((s, r) => s + Number(r._sum.diterima ?? 0), 0);
  const totalBeban = bebanRows.reduce((s, r) => s + Number(r._sum.nominal ?? 0), 0);
  const labaBersih = totalPendapatan - totalBeban;
  const targetDate = new Date(year, month + 1, 0, 23, 59, 59, 999);

  let totalHargaBeli = 0;
  let totalNilaiBuku = 0;

  for (const a of allAset) {
    const hb = Number(a.hargaBeli);
    totalHargaBeli += hb;
    totalNilaiBuku += calcNilaiBuku(
      hb,
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      targetDate
    );
  }

  const totalAset = totalNilaiBuku;
  const totalAkumulasiPenyusutan = Math.max(0, totalHargaBeli - totalAset);

  // Ringkas liabilitas per kategori agar tabel proporsional dan tidak kepanjangan
  const liabilitasKategoriMap = new Map<string, number>();
  for (const l of activeLiabilitas) {
    const kat = l.kategori || "Hutang Usaha";
    const rate = l.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    const sisa = Number(l.sisa) * rate;
    liabilitasKategoriMap.set(kat, (liabilitasKategoriMap.get(kat) || 0) + sisa);
  }
  const liabilitasKategoriRows = Array.from(liabilitasKategoriMap.entries()).map(([kategori, total]) => ({
    kategori,
    total: Math.round(total),
  }));

  const totalLiabilitas = liabilitasKategoriRows.reduce((s, l) => s + l.total, 0);
  const totalEkuitas = totalAset - totalLiabilitas;
  const modalPemilik = totalEkuitas - labaBersih;

  const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    period: { year, month, label: `${BULAN[month]} ${year}` },
    neraca: {
      asetRingkasan: {
        totalUnit: allAset.length,
        totalHargaBeli,
        totalAkumulasiPenyusutan,
        nilaiBuku: totalAset,
      },
      totalAset,
      liabilitas: liabilitasKategoriRows,
      totalLiabilitas,
      ekuitas: { labaRugiBerjalan: labaBersih, modalPemilik },
      totalEkuitas,
    },
    labaRugi: {
      pendapatan: pendapatanRows.map(r => ({ label: r.liniBisnis, count: r._count.id, total: Number(r._sum.diterima ?? 0) })),
      totalPendapatan,
      beban: bebanRows.map(r => ({ label: r.kategori, count: r._count.id, total: Number(r._sum.nominal ?? 0) })),
      totalBeban,
      labaBersih,
    },
  });
}

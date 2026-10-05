import { NextRequest, NextResponse } from "next/server";
import { getExchangeRate } from "@/lib/exchangeRate";
import { prisma } from "@/lib/prisma";

function calcNilaiBuku(
  hargaBeli: number,
  nilaiResidu: number,
  umurThn: number,
  tahunPembelian: Date
): number {
  const now = new Date();
  const bulanBerjalan =
    (now.getFullYear() - tahunPembelian.getFullYear()) * 12 +
    (now.getMonth() - tahunPembelian.getMonth());
  const umurBulan = umurThn * 12;
  const depBulanan = (hargaBeli - nilaiResidu) / umurBulan;
  return Math.max(nilaiResidu, hargaBeli - depBulanan * Math.min(bulanBerjalan, umurBulan));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));
  const entitas = (searchParams.get("entitas") ?? "SEMUA").toUpperCase();

  const range = {
    gte: new Date(year, month, 1),
    lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
  };

  // Map entitas tab → substring yang dicari di liniBisnis / kategori
  const ENTITAS_MAP: Record<string, string> = {
    ROBOTICS: "Robotics",
    STORE: "Store",
    PROJECT: "Project",
  };
  const keyword = ENTITAS_MAP[entitas] ?? null;

  const usdRate = await getExchangeRate("USD", "IDR");

  // ── Pendapatan (Pemasukan) ────────────────────────────
  const pemasukanWhere: Record<string, unknown> = { tanggal: range };
  if (keyword) pemasukanWhere.liniBisnis = { contains: keyword };

  const pendapatanRaw = await prisma.pemasukan.groupBy({
    by: ["liniBisnis", "mataUang"],
    _sum: { diterima: true },
    _count: { id: true },
    where: pemasukanWhere,
  });

  const pendapatanMap = new Map();
  for (const r of pendapatanRaw) {
    const rate = r.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    const val = Number(r._sum.diterima || 0) * rate;
    const key = r.liniBisnis || "Lain-lain";
    if (!pendapatanMap.has(key)) {
      pendapatanMap.set(key, { label: key, count: 0, total: 0 });
    }
    const current = pendapatanMap.get(key);
    current.count += r._count.id;
    current.total += val;
  }
  const pendapatanRows = Array.from(pendapatanMap.values()).sort((a, b) => b.total - a.total);

  // ── Beban (Pengeluaran) ──────────────────────────────
  const pengeluaranWhere: Record<string, unknown> = { tanggal: range };
  if (keyword) pengeluaranWhere.kategori = { contains: keyword };

  const bebanRaw = await prisma.pengeluaran.groupBy({
    by: ["kategori", "mataUang"],
    _sum: { nominal: true },
    _count: { id: true },
    where: pengeluaranWhere,
  });

  const bebanMap = new Map();
  for (const r of bebanRaw) {
    const rate = r.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    const val = Number(r._sum.nominal || 0) * rate;
    const key = r.kategori || "Lain-lain";
    if (!bebanMap.has(key)) {
      bebanMap.set(key, { label: key, count: 0, total: 0 });
    }
    const current = bebanMap.get(key);
    current.count += r._count.id;
    current.total += val;
  }
  const bebanRows = Array.from(bebanMap.values()).sort((a, b) => b.total - a.total);

  const totalPendapatan = pendapatanRows.reduce((s, r) => s + r.total, 0);
  const totalBeban = bebanRows.reduce((s, r) => s + r.total, 0);
  const labaBersih = totalPendapatan - totalBeban;

  // ── Aset (semua — tidak ada filter entitas) ───────────
  const allAset = await prisma.aset.findMany({
    select: {
      namaAset: true,
      kode: true,
      lokasi: true,
      hargaBeli: true,
      nilaiResidu: true,
      umurEkonomisThn: true,
      tahunPembelian: true,
    },
    orderBy: { namaAset: "asc" },
  });

  const asetDetail = allAset.map((a) => ({
    namaAset: a.namaAset,
    kode: a.kode,
    lokasi: a.lokasi,
    hargaBeli: Number(a.hargaBeli),
    nilaiBuku: calcNilaiBuku(
      Number(a.hargaBeli),
      Number(a.nilaiResidu),
      a.umurEkonomisThn,
      new Date(a.tahunPembelian)
    ),
  }));

  const totalAset = asetDetail.reduce((s, a) => s + a.nilaiBuku, 0);
  const totalLiabilitas = 0; // Belum ada tabel liabilitas

  return NextResponse.json({
    period: { year, month },
    entitas,
    labaRugi: {
      pendapatan: pendapatanRows.map((r) => ({
        label: r.liniBisnis,
        count: r._count.id,
        total: Number(r._sum.diterima ?? 0),
      })),
      totalPendapatan,
      beban: bebanRows.map((r) => ({
        label: r.kategori,
        count: r._count.id,
        total: Number(r._sum.nominal ?? 0),
      })),
      totalBeban,
      labaBersih,
    },
    neraca: {
      aset: asetDetail,
      totalAset,
      liabilitas: [],
      totalLiabilitas,
      ekuitas: {
        labaRugiBerjalan: labaBersih,
        total: totalAset - totalLiabilitas,
      },
    },
  });
}

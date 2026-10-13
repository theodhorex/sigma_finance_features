import { NextRequest, NextResponse } from "next/server";
import { getExchangeRate } from "@/lib/exchangeRate";
import { calcNilaiBuku } from "@/lib/depresiasi";
import { prisma } from "@/lib/prisma";


export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));
  const entitas = (searchParams.get("entitas") ?? "SEMUA").toUpperCase();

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

  const targetDate = new Date(year, month + 1, 0, 23, 59, 59, 999);
  const asetDetail = allAset.map((a) => ({
    namaAset: a.namaAset,
    kode: a.kode,
    lokasi: a.lokasi,
    hargaBeli: Number(a.hargaBeli),
    nilaiBuku: calcNilaiBuku(
      Number(a.hargaBeli),
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      targetDate
    ),
  }));

  const totalAset = asetDetail.reduce((s, a) => s + a.nilaiBuku, 0);

  // ── Liabilitas (Kewajiban aktif per akhir periode) ────
  const activeLiabilitas = await prisma.liabilitas.findMany({
    where: {
      tanggal: { lte: targetDate },
      sisa: { gt: 0 },
    },
    orderBy: [{ kategori: "asc" }, { sisa: "desc" }],
  });

  const liabilitasDetail = activeLiabilitas.map((l) => {
    const rate = l.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    return {
      id: l.id,
      nama: l.nama,
      kategori: l.kategori,
      pihakPemberi: l.pihakPemberi,
      nominal: Number(l.nominal) * rate,
      terbayar: Number(l.terbayar) * rate,
      sisa: Number(l.sisa) * rate,
      status: l.status,
    };
  });

  const totalLiabilitas = liabilitasDetail.reduce((s, l) => s + l.sisa, 0);
  const totalEkuitas = totalAset - totalLiabilitas;
  const modalPemilik = totalEkuitas - labaBersih;

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    period: { year, month },
    entitas,
    labaRugi: {
      pendapatan: pendapatanRows.map((r) => ({
        label: r.label,
        count: r.count,
        total: r.total,
      })),
      totalPendapatan,
      beban: bebanRows.map((r) => ({
        label: r.label,
        count: r.count,
        total: r.total,
      })),
      totalBeban,
      labaBersih,
    },
    neraca: {
      aset: asetDetail,
      totalAset,
      liabilitas: liabilitasDetail,
      totalLiabilitas,
      ekuitas: {
        modalPemilik,
        labaRugiBerjalan: labaBersih,
        total: totalEkuitas,
      },
      totalPasiva: totalLiabilitas + totalEkuitas,
      isBalanced: Math.abs(totalAset - (totalLiabilitas + totalEkuitas)) < 0.01,
    },
  });
}

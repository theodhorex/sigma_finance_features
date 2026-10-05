import { NextRequest, NextResponse } from "next/server";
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

  // ── Pendapatan (Pemasukan) ────────────────────────────
  const pemasukanWhere: Record<string, unknown> = { tanggal: range };
  if (keyword) pemasukanWhere.liniBisnis = { contains: keyword };

  const pendapatanRows = await prisma.pemasukan.groupBy({
    by: ["liniBisnis"],
    _sum: { diterima: true },
    _count: { id: true },
    where: pemasukanWhere,
    orderBy: { _sum: { diterima: "desc" } },
  });

  // ── Beban (Pengeluaran) ──────────────────────────────
  const pengeluaranWhere: Record<string, unknown> = { tanggal: range };
  if (keyword) pengeluaranWhere.kategori = { contains: keyword };

  const bebanRows = await prisma.pengeluaran.groupBy({
    by: ["kategori"],
    _sum: { nominal: true },
    _count: { id: true },
    where: pengeluaranWhere,
    orderBy: { _sum: { nominal: "desc" } },
  });

  const totalPendapatan = pendapatanRows.reduce(
    (s, r) => s + Number(r._sum.diterima ?? 0), 0
  );
  const totalBeban = bebanRows.reduce(
    (s, r) => s + Number(r._sum.nominal ?? 0), 0
  );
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

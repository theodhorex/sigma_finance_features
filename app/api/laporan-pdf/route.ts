import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function calcNilaiBuku(hargaBeli: number, nilaiResidu: number, umurThn: number, tahunPembelian: Date) {
  const now = new Date();
  const bulan = (now.getFullYear() - tahunPembelian.getFullYear()) * 12 + (now.getMonth() - tahunPembelian.getMonth());
  const umurBulan = umurThn * 12;
  return Math.max(nilaiResidu, hargaBeli - ((hargaBeli - nilaiResidu) / umurBulan) * Math.min(bulan, umurBulan));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));

  const range = {
    gte: new Date(year, month, 1),
    lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
  };

  const [pendapatanRows, bebanRows, allAset] = await Promise.all([
    prisma.pemasukan.groupBy({ by: ["liniBisnis"], _sum: { diterima: true }, _count: { id: true }, where: { tanggal: range }, orderBy: { _sum: { diterima: "desc" } } }),
    prisma.pengeluaran.groupBy({ by: ["kategori"], _sum: { nominal: true }, _count: { id: true }, where: { tanggal: range }, orderBy: { _sum: { nominal: "desc" } } }),
    prisma.aset.findMany({ select: { namaAset: true, kode: true, hargaBeli: true, nilaiResidu: true, umurEkonomisThn: true, tahunPembelian: true } }),
  ]);

  const totalPendapatan = pendapatanRows.reduce((s, r) => s + Number(r._sum.diterima ?? 0), 0);
  const totalBeban = bebanRows.reduce((s, r) => s + Number(r._sum.nominal ?? 0), 0);
  const labaBersih = totalPendapatan - totalBeban;
  const totalAset = allAset.reduce((s, a) => s + calcNilaiBuku(Number(a.hargaBeli), Number(a.nilaiResidu), a.umurEkonomisThn, new Date(a.tahunPembelian)), 0);

  const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

  return NextResponse.json({
    period: { year, month, label: `${BULAN[month]} ${year}` },
    neraca: {
      aset: allAset.map(a => ({
        nama: `${a.namaAset}${a.kode ? ` (${a.kode})` : ""}`,
        nilaiBuku: calcNilaiBuku(Number(a.hargaBeli), Number(a.nilaiResidu), a.umurEkonomisThn, new Date(a.tahunPembelian)),
      })),
      totalAset,
      liabilitas: [],
      totalLiabilitas: 0,
      ekuitas: { labaRugiBerjalan: labaBersih, modalPemilik: 0 },
      totalEkuitas: labaBersih,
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

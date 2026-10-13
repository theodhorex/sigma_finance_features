import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calcNilaiBuku } from "@/lib/depresiasi";


export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));

  const range = {
    gte: new Date(year, month, 1),
    lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
  };

  const [pendapatanRows, bebanRows, allAset, activeLiabilitas] = await Promise.all([
    prisma.pemasukan.groupBy({ by: ["liniBisnis"], _sum: { diterima: true }, _count: { id: true }, where: { tanggal: range }, orderBy: { _sum: { diterima: "desc" } } }),
    prisma.pengeluaran.groupBy({ by: ["kategori"], _sum: { nominal: true }, _count: { id: true }, where: { tanggal: range }, orderBy: { _sum: { nominal: "desc" } } }),
    prisma.aset.findMany({ select: { namaAset: true, kode: true, hargaBeli: true, nilaiResidu: true, umurEkonomisThn: true, tahunPembelian: true } }),
    prisma.liabilitas.findMany({
      where: { tanggal: { lte: range.lte }, sisa: { gt: 0 } },
      orderBy: [{ kategori: "asc" }, { sisa: "desc" }],
    }),
  ]);

  const totalPendapatan = pendapatanRows.reduce((s, r) => s + Number(r._sum.diterima ?? 0), 0);
  const totalBeban = bebanRows.reduce((s, r) => s + Number(r._sum.nominal ?? 0), 0);
  const labaBersih = totalPendapatan - totalBeban;
  const targetDate = new Date(year, month + 1, 0, 23, 59, 59, 999);
  const totalAset = allAset.reduce(
    (s, a) =>
      s +
      calcNilaiBuku(
        Number(a.hargaBeli),
        a.nilaiResidu ? Number(a.nilaiResidu) : null,
        a.umurEkonomisThn,
        a.tahunPembelian,
        targetDate
      ),
    0
  );

  const liabilitasRows = activeLiabilitas.map((l) => ({
    nama: l.pihakPemberi ? `${l.nama} (${l.pihakPemberi})` : l.nama,
    kategori: l.kategori,
    sisa: Number(l.sisa),
  }));
  const totalLiabilitas = liabilitasRows.reduce((s, l) => s + l.sisa, 0);
  const totalEkuitas = totalAset - totalLiabilitas;
  const modalPemilik = totalEkuitas - labaBersih;

  const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

  return NextResponse.json({
    period: { year, month, label: `${BULAN[month]} ${year}` },
    neraca: {
      aset: allAset.map((a) => ({
        nama: `${a.namaAset}${a.kode ? ` (${a.kode})` : ""}`,
        nilaiBuku: calcNilaiBuku(
          Number(a.hargaBeli),
          a.nilaiResidu ? Number(a.nilaiResidu) : null,
          a.umurEkonomisThn,
          a.tahunPembelian,
          targetDate
        ),
      })),
      totalAset,
      liabilitas: liabilitasRows,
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

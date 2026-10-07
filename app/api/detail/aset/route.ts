import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hitungDepresiasiAset } from "@/lib/depresiasi";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const year = searchParams.get("year") ? parseInt(searchParams.get("year")!) : null;
  const statusFilter = searchParams.get("status") ?? "ALL"; // ALL | AKTIF | HABIS_MANFAAT | BELUM_LENGKAP
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const limit = Math.min(100, parseInt(searchParams.get("limit") ?? "25"));
  const skip = (page - 1) * limit;
  const q = searchParams.get("q") ?? "";
  const isSuggest = searchParams.get("suggest") === "1";

  const baseWhere: Record<string, unknown> = {};

  if (year) {
    baseWhere.tahunPembelian = {
      gte: new Date(year, 0, 1),
      lte: new Date(year, 11, 31, 23, 59, 59),
    };
  }

  if (q) {
    baseWhere.namaAset = { contains: q };
  }

  const where: Record<string, unknown> = { ...baseWhere };

  if (statusFilter === "BELUM_LENGKAP") {
    where.OR = [
      { tahunPembelian: null },
      { umurEkonomisThn: null },
      { nilaiResidu: null },
    ];
  } else if (statusFilter === "AKTIF" || statusFilter === "HABIS_MANFAAT") {
    where.tahunPembelian = { not: null };
    where.umurEkonomisThn = { not: null };
    where.nilaiResidu = { not: null };
  }

  // Mode suggest untuk autocomplete
  if (isSuggest && q) {
    const suggestions = await prisma.aset.findMany({
      where: baseWhere,
      select: { namaAset: true },
      distinct: ["namaAset"],
      orderBy: { namaAset: "asc" },
      take: 8,
    });
    return NextResponse.json({ suggestions: suggestions.map((r) => r.namaAset) });
  }

  const [allBase, allMatching, rows, total] = await Promise.all([
    prisma.aset.findMany({
      where: baseWhere,
      select: {
        hargaBeli: true,
        nilaiResidu: true,
        umurEkonomisThn: true,
        tahunPembelian: true,
      },
    }),
    prisma.aset.findMany({
      where,
      select: {
        hargaBeli: true,
        nilaiResidu: true,
        umurEkonomisThn: true,
        tahunPembelian: true,
      },
    }),
    prisma.aset.findMany({
      where,
      orderBy: [{ namaAset: "asc" }, { kode: "asc" }],
      skip,
      take: limit,
    }),
    prisma.aset.count({ where }),
  ]);

  const now = new Date();

  // Hitung total tab counts dari base (tidak terpengaruh statusFilter yang sedang aktif)
  let countBelumLengkap = 0;
  let countAktif = 0;
  let countHabisManfaat = 0;

  for (const a of allBase) {
    const dep = hitungDepresiasiAset(
      Number(a.hargaBeli),
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      now
    );
    if (dep.status === "BELUM_LENGKAP") countBelumLengkap++;
    else if (dep.status === "AKTIF") countAktif++;
    else if (dep.status === "HABIS_MANFAAT") countHabisManfaat++;
  }

  // Hitung total agregat kartu ringkasan untuk data yang sedang difilter saat ini
  let totalNilaiBuku = 0;
  let totalHargaBeli = 0;
  let totalAkumulasiDepresiasi = 0;

  for (const a of allMatching) {
    const dep = hitungDepresiasiAset(
      Number(a.hargaBeli),
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      now
    );
    totalHargaBeli += Number(a.hargaBeli);
    totalNilaiBuku += dep.nilaiBuku;
    totalAkumulasiDepresiasi += dep.akumulasiDepresiasi;
  }

  const enriched = rows.map((a) => {
    const dep = hitungDepresiasiAset(
      Number(a.hargaBeli),
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      now
    );

    return {
      id: a.id,
      namaAset: a.namaAset,
      kode: a.kode,
      spesifikasi: a.spesifikasi,
      lokasi: a.lokasi,
      hargaBeli: Number(a.hargaBeli),
      nilaiResidu: a.nilaiResidu ? Number(a.nilaiResidu) : null,
      umurEkonomisThn: a.umurEkonomisThn,
      tahunPembelian: a.tahunPembelian ? a.tahunPembelian.toISOString() : null,
      keterangan: a.keterangan,
      imageUrl: a.imageUrl,
      depresiasiTahunan: dep.depresiasiTahunan,
      depresiasiBulanan: dep.depresiasiBulanan,
      bulanTerpakai: dep.bulanTerpakai,
      akumulasiDepresiasi: dep.akumulasiDepresiasi,
      nilaiBuku: dep.nilaiBuku,
      persenPenyusutan: dep.persenPenyusutan,
      status: dep.status,
      isComplete: dep.isComplete,
    };
  });

  // Jika ada filter khusus AKTIF atau HABIS_MANFAAT yang dihitung runtime
  const filteredData = (statusFilter === "AKTIF" || statusFilter === "HABIS_MANFAAT")
    ? enriched.filter((item) => item.status === statusFilter)
    : enriched;

  return NextResponse.json({
    data: filteredData,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalNilaiBuku,
      totalHargaBeli,
      totalAkumulasiDepresiasi,
      counts: {
        total: allBase.length,
        aktif: countAktif,
        habisManfaat: countHabisManfaat,
        belumLengkap: countBelumLengkap,
      },
    },
  });
}

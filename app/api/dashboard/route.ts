import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getExchangeRate } from "@/lib/exchangeRate";
import { calcNilaiBuku } from "@/lib/depresiasi";
import { calculateSaldoKategori } from "@/lib/categorize";

/**
 * Filter rentang tanggal periode bulan.
 * Catatan penting: Parameter `month` bertipe 0-indexed (0 = Januari, 1 = Februari, ..., 11 = Desember)
 * sesuai konvensi JavaScript Date API.
 */
function monthRange(year: number, month: number) {
  const start = new Date(year, month, 1, 0, 0, 0, 0);
  const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
  return { gte: start, lte: end };
}


export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));

  const range = monthRange(year, month);
  const usdRate = await getExchangeRate("USD", "IDR");

  const jurnalSekunder = await prisma.jurnalNeraca.findMany({
    where: {
      jenisEfek: "SEKUNDER",
      tanggal: range,
    },
    select: {
      pemasukanId: true,
      pengeluaranId: true,
    },
  });

  const excludedPemasukanIds = jurnalSekunder
    .map((j) => j.pemasukanId)
    .filter((id): id is string => Boolean(id));
  const excludedPengeluaranIds = jurnalSekunder
    .map((j) => j.pengeluaranId)
    .filter((id): id is string => Boolean(id));

  const pemasukanWhere: Record<string, unknown> = { tanggal: range };
  if (excludedPemasukanIds.length > 0) {
    pemasukanWhere.id = { notIn: excludedPemasukanIds };
  }

  const pengeluaranWhere: Record<string, unknown> = { tanggal: range };
  if (excludedPengeluaranIds.length > 0) {
    pengeluaranWhere.id = { notIn: excludedPengeluaranIds };
  }

  const [pemasukanAgg, pengeluaranAgg, pemasukanCount, pengeluaranCount, allAset, pengeluaranPerKategori] = await Promise.all([
    prisma.pemasukan.groupBy({
      by: ["mataUang"],
      _sum: { diterima: true, total: true, sisa: true },
      where: pemasukanWhere,
    }),
    prisma.pengeluaran.groupBy({
      by: ["mataUang"],
      _sum: { nominal: true },
      where: pengeluaranWhere,
    }),
    prisma.pemasukan.count({ where: pemasukanWhere }),
    prisma.pengeluaran.count({ where: pengeluaranWhere }),
    prisma.aset.findMany({
      select: { hargaBeli: true, nilaiResidu: true, umurEkonomisThn: true, tahunPembelian: true },
    }),
    prisma.pengeluaran.groupBy({
      by: ["kategori"],
      _sum: { nominal: true },
      _count: { id: true },
      where: pengeluaranWhere,
      orderBy: { _sum: { nominal: "desc" } },
      take: 5,
    }),
  ]);

  // ── Hitung nilai buku semua aset ───────────────────────
  const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59, 999);
  const totalNilaiBuku = allAset.reduce((acc, a) => {
    return acc + calcNilaiBuku(
      Number(a.hargaBeli),
      a.nilaiResidu ? Number(a.nilaiResidu) : null,
      a.umurEkonomisThn,
      a.tahunPembelian,
      endOfMonth
    );
  }, 0);

  let totalInvoiced = 0, totalDiterima = 0, totalSisa = 0;
  for (const p of pemasukanAgg) {
    const rate = p.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    totalInvoiced += Number(p._sum.total || 0) * rate;
    totalDiterima += Number(p._sum.diterima || 0) * rate;
    totalSisa += Number(p._sum.sisa || 0) * rate;
  }

  let totalPengeluaran = 0;
  for (const p of pengeluaranAgg) {
    const rate = p.mataUang.toUpperCase() === "USD" ? usdRate : 1;
    totalPengeluaran += Number(p._sum.nominal || 0) * rate;
  }

  // ── 1. Saldo Kas Berjalan Kumulatif (sampai akhir periode lte: endOfMonth) ──
  // Kumulatif: Mencakup seluruh mutasi Kas Berjalan dari awal historis hingga akhir bulan yang dipilih
  const [jurnalKasAgg, kasKategori] = await Promise.all([
    prisma.jurnalNeraca.groupBy({
      by: ["posisi"],
      _sum: { nominal: true },
      where: {
        kategoriNeraca: "ASET",
        kategoriTujuan: "Kas Berjalan",
        tanggal: { lte: endOfMonth },
      },
    }),
    prisma.kategoriTujuan.findUnique({
      where: { nama: "Kas Berjalan" },
      select: { saldoNormal: true },
    }),
  ]);

  let debitKas = 0;
  let kreditKas = 0;
  for (const j of jurnalKasAgg) {
    const val = Number(j._sum.nominal || 0);
    if (j.posisi === "DEBIT") debitKas += val;
    if (j.posisi === "KREDIT") kreditKas += val;
  }
  // Saldo kas kumulatif memakai saldoNormal dari tabel KategoriTujuan
  const kasBerjalanDariJurnal = calculateSaldoKategori(
    "ASET",
    debitKas,
    kreditKas,
    kasKategori?.saldoNormal
  );
  const saldoKas = kasBerjalanDariJurnal;

  // ── 2. Mutasi Kas Berjalan Per Periode Berjalan (tanggal: range) ──
  // Per Periode: Hanya mencatat mutasi uang kas yang terjadi di dalam bulan berjalan (month 0-indexed)
  const [jurnalKasMasukAgg, jurnalKasKeluarAgg] = await Promise.all([
    // Penerimaan Kas: Total mutasi DEBIT Kas Berjalan (jenisEfek UTAMA) dalam periode berjalan
    prisma.jurnalNeraca.aggregate({
      _sum: { nominal: true },
      where: {
        kategoriNeraca: "ASET",
        kategoriTujuan: "Kas Berjalan",
        posisi: "DEBIT",
        jenisEfek: "UTAMA",
        tanggal: range,
      },
    }),
    // Pengeluaran Kas: Total mutasi KREDIT Kas Berjalan dalam periode berjalan
    prisma.jurnalNeraca.aggregate({
      _sum: { nominal: true },
      where: {
        kategoriNeraca: "ASET",
        kategoriTujuan: "Kas Berjalan",
        posisi: "KREDIT",
        tanggal: range,
      },
    }),
  ]);

  const penerimaanKas = Number(jurnalKasMasukAgg._sum.nominal || 0);
  const pengeluaranKas = Number(jurnalKasKeluarAgg._sum.nominal || 0);
  const arusKasBersih = penerimaanKas - pengeluaranKas;

  return NextResponse.json({
    period: { year, month },
    pemasukan: {
      total: totalDiterima,
      totalInvoiced,
      totalSisa,
      count: pemasukanCount,
    },
    pengeluaran: {
      total: totalPengeluaran,
      count: pengeluaranCount,
      byKategori: pengeluaranPerKategori.map((k) => ({
        kategori: k.kategori,
        total: Number(k._sum.nominal ?? 0),
        count: k._count.id,
      })),
    },
    net: totalDiterima - totalPengeluaran,
    aset: { count: allAset.length, totalNilaiBuku },
    kasBerjalanDariJurnal,
    arusKas: {
      saldoKas,
      penerimaanKas,
      pengeluaranKas,
      arusKasBersih,
    },
  });
}


import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getExchangeRate } from "@/lib/exchangeRate";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const year = searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : null;
    const month = searchParams.get("month") !== null && searchParams.get("month") !== ""
      ? parseInt(searchParams.get("month")!, 10)
      : null;

    const type = searchParams.get("type") ?? "ALL"; // ALL | MASUK | KELUAR | MUTASI
    const akun = searchParams.get("akun") || null;
    const q = searchParams.get("q")?.trim() ?? "";
    const isSuggest = searchParams.get("suggest") === "1";

    const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "25", 10)));
    const skip = (page - 1) * limit;

    // Date range filter
    let dateFilter: { gte?: Date; lte?: Date } | undefined;
    if (year !== null && !isNaN(year)) {
      if (month !== null && !isNaN(month) && month >= 0 && month <= 11) {
        dateFilter = {
          gte: new Date(year, month, 1),
          lte: new Date(year, month + 1, 0, 23, 59, 59, 999),
        };
      } else {
        dateFilter = {
          gte: new Date(year, 0, 1),
          lte: new Date(year, 11, 31, 23, 59, 59, 999),
        };
      }
    }

    const usdRate = await getExchangeRate("USD", "IDR");

    // Suggest mode for autocomplete search
    if (isSuggest && q) {
      const [pemSug, pengSug, pindahSug] = await Promise.all([
        prisma.pemasukan.findMany({
          where: { keterangan: { contains: q } },
          select: { keterangan: true },
          take: 5,
        }),
        prisma.pengeluaran.findMany({
          where: { nama: { contains: q } },
          select: { nama: true },
          take: 5,
        }),
        prisma.pindahAkun.findMany({
          where: {
            OR: [
              { catatan: { contains: q } },
              { dariAkun: { contains: q } },
              { keAkun: { contains: q } },
            ],
          },
          select: { catatan: true, dariAkun: true, keAkun: true },
          take: 5,
        }),
      ]);

      const suggestions = new Set<string>();
      pemSug.forEach((r) => r.keterangan && suggestions.add(r.keterangan));
      pengSug.forEach((r) => r.nama && suggestions.add(r.nama));
      pindahSug.forEach((r) => {
        if (r.catatan) suggestions.add(r.catatan);
        if (r.dariAkun) suggestions.add(r.dariAkun);
        if (r.keAkun) suggestions.add(r.keAkun);
      });

      return NextResponse.json({ suggestions: Array.from(suggestions).slice(0, 8) });
    }

    // Build conditions for each table
    const wherePem: Record<string, unknown> = {};
    const wherePeng: Record<string, unknown> = {};
    const wherePindah: Record<string, unknown> = {};

    if (dateFilter) {
      wherePem.tanggal = dateFilter;
      wherePeng.tanggal = dateFilter;
      wherePindah.tanggal = dateFilter;
    }

    if (akun) {
      wherePem.akunTujuan = akun;
      wherePeng.sumberAkun = akun;
      wherePindah.OR = [{ dariAkun: akun }, { keAkun: akun }];
    }

    if (q) {
      wherePem.keterangan = { contains: q };
      wherePeng.nama = { contains: q };
      wherePindah.OR = [
        ...(Array.isArray(wherePindah.OR) ? wherePindah.OR : []),
        { catatan: { contains: q } },
        { dariAkun: { contains: q } },
        { keAkun: { contains: q } },
      ];
    }

    // Query data based on selected type
    const fetchPem = type === "ALL" || type === "MASUK";
    const fetchPeng = type === "ALL" || type === "KELUAR";
    const fetchPindah = type === "ALL" || type === "MUTASI";

    const [rawPem, rawPeng, rawPindah, allAccountsRaw] = await Promise.all([
      fetchPem
        ? prisma.pemasukan.findMany({
            where: wherePem,
            orderBy: { tanggal: "asc" },
          })
        : Promise.resolve([]),
      fetchPeng
        ? prisma.pengeluaran.findMany({
            where: wherePeng,
            orderBy: { tanggal: "asc" },
          })
        : Promise.resolve([]),
      fetchPindah
        ? prisma.pindahAkun.findMany({
            where: wherePindah,
            orderBy: { tanggal: "asc" },
          })
        : Promise.resolve([]),
      // All distinct accounts for dropdown options
      Promise.all([
        prisma.pemasukan.findMany({ select: { akunTujuan: true }, distinct: ["akunTujuan"] }),
        prisma.pengeluaran.findMany({ select: { sumberAkun: true }, distinct: ["sumberAkun"] }),
        prisma.pindahAkun.findMany({ select: { dariAkun: true, keAkun: true }, distinct: ["dariAkun", "keAkun"] }),
      ]),
    ]);

    const uniqueAccounts = Array.from(
      new Set(
        [
          ...allAccountsRaw[0].map((r) => r.akunTujuan),
          ...allAccountsRaw[1].map((r) => r.sumberAkun),
          ...allAccountsRaw[2].flatMap((r) => [r.dariAkun, r.keAkun]),
        ].filter(Boolean)
      )
    ).sort();

    interface KasItem {
      id: string;
      sourceId: string;
      tanggal: string;
      deskripsi: string;
      kategori: string;
      akun: string;
      tipe: "MASUK" | "KELUAR" | "MUTASI";
      nominalMasuk: number;
      nominalKeluar: number;
      nominalMutasi: number;
      mataUang: string;
      nominalAsli: number;
      status: string;
      catatan: string | null;
      saldoBerjalan?: number;
    }

    const items: KasItem[] = [];

    rawPem.forEach((p) => {
      const isUsd = p.mataUang.toUpperCase() === "USD";
      const idrAmount = Number(p.total) * (isUsd ? usdRate : 1);
      items.push({
        id: `pem-${p.id}`,
        sourceId: p.id,
        tanggal: p.tanggal.toISOString(),
        deskripsi: p.keterangan,
        kategori: p.liniBisnis || "Pemasukan",
        akun: p.akunTujuan,
        tipe: "MASUK",
        nominalMasuk: idrAmount,
        nominalKeluar: 0,
        nominalMutasi: 0,
        mataUang: p.mataUang,
        nominalAsli: Number(p.total),
        status: p.status,
        catatan: p.catatan,
      });
    });

    rawPeng.forEach((p) => {
      const isUsd = p.mataUang.toUpperCase() === "USD";
      const idrAmount = Number(p.nominal) * (isUsd ? usdRate : 1);
      items.push({
        id: `peng-${p.id}`,
        sourceId: p.id,
        tanggal: p.tanggal.toISOString(),
        deskripsi: p.nama,
        kategori: p.kategori || "Pengeluaran",
        akun: p.sumberAkun,
        tipe: "KELUAR",
        nominalMasuk: 0,
        nominalKeluar: idrAmount,
        nominalMutasi: 0,
        mataUang: p.mataUang,
        nominalAsli: Number(p.nominal),
        status: "LUNAS",
        catatan: p.catatan,
      });
    });

    rawPindah.forEach((p) => {
      const isUsd = p.mataUangAsal.toUpperCase() === "USD";
      const idrAmount = Number(p.nominal) * (isUsd ? usdRate : 1);

      let masuk = 0;
      let keluar = 0;
      if (akun) {
        if (p.keAkun === akun) masuk = idrAmount;
        if (p.dariAkun === akun) keluar = idrAmount;
      }

      items.push({
        id: `pindah-${p.id}`,
        sourceId: p.id,
        tanggal: p.tanggal.toISOString(),
        deskripsi: p.catatan || `Transfer: ${p.dariAkun} → ${p.keAkun}`,
        kategori: "Pindah Akun (Mutasi Kas)",
        akun: `${p.dariAkun} → ${p.keAkun}`,
        tipe: "MUTASI",
        nominalMasuk: masuk,
        nominalKeluar: keluar,
        nominalMutasi: idrAmount,
        mataUang: p.mataUangAsal,
        nominalAsli: Number(p.nominal),
        status: "LUNAS",
        catatan: p.catatan,
      });
    });

    // Sort items chronologically by date ascending to calculate running balance
    items.sort((a, b) => new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime());

    let running = 0;
    let totalMasuk = 0;
    let totalKeluar = 0;
    let totalMutasi = 0;
    let countMasuk = 0;
    let countKeluar = 0;
    let countMutasi = 0;

    items.forEach((item) => {
      if (item.tipe === "MASUK") {
        totalMasuk += item.nominalMasuk;
        countMasuk++;
      } else if (item.tipe === "KELUAR") {
        totalKeluar += item.nominalKeluar;
        countKeluar++;
      } else if (item.tipe === "MUTASI") {
        totalMutasi += item.nominalMutasi;
        countMutasi++;
        if (akun) {
          totalMasuk += item.nominalMasuk;
          totalKeluar += item.nominalKeluar;
        }
      }

      running += item.nominalMasuk - item.nominalKeluar;
      item.saldoBerjalan = running;
    });

    const netKas = totalMasuk - totalKeluar;
    const saldoAkhir = running;

    // Display sort: descending by date (most recent first)
    const displayItems = [...items].reverse();

    const total = displayItems.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const paginated = displayItems.slice(skip, skip + limit);

    return NextResponse.json({
      data: paginated,
      meta: {
        total,
        page,
        limit,
        totalPages,
        totalMasuk,
        totalKeluar,
        netKas,
        saldoAkhir,
        totalMutasi,
        countMasuk,
        countKeluar,
        countMutasi,
      },
      options: {
        accounts: uniqueAccounts,
        years: [2026, 2025, 2024, 2023],
      },
    });
  } catch (error) {
    console.error("[KAS_BERJALAN_API_ERROR]", error);
    const msg = error instanceof Error ? error.message : "Terjadi kesalahan internal server.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

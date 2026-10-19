import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateSaldoByNormal, calculateSaldoKategori } from "@/lib/categorize";
import { hitungDepresiasiAset } from "@/lib/depresiasi";
import { getExchangeRate } from "@/lib/exchangeRate";
import { PosisiMutasi } from "@prisma/client";

export interface RincianTransaksiItem {
  id: string;
  tanggal: Date | string;
  deskripsi: string | null;
  nominal: number;
  posisi: "DEBIT" | "KREDIT";
  sumber: string;
  jenisEfek: string;
}

/**
 * GET /api/kategori-tujuan/[id]/transaksi?year=&month=&limit=&offset=&includeReferensi=
 *
 * Catatan penting konvensi waktu:
 * Parameter `month` bertipe 0-indexed (0 = Januari, 1 = Februari, ..., 11 = Desember)
 * sesuai konvensi JavaScript Date API yang digunakan di seluruh aplikasi.
 * Jika `year` dan `month` tidak disertakan, mengembalikan rincian transaksi kumulatif seluruh waktu.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const kategori = await prisma.kategoriTujuan.findUnique({
    where: { id },
  });

  if (!kategori) {
    return NextResponse.json(
      { error: "Kategori Tujuan tidak ditemukan." },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(req.url);
  const yearParam = searchParams.get("year");
  const monthParam = searchParams.get("month");
  const limitParam = searchParams.get("limit");
  const offsetParam = searchParams.get("offset");
  const includeReferensi = searchParams.get("includeReferensi") === "true";

  const hasYear = yearParam !== null && yearParam.trim() !== "";
  const hasMonth = monthParam !== null && monthParam.trim() !== "";

  let dateFilter: { gte: Date; lte: Date } | undefined;
  let parsedYear: number | null = null;
  let parsedMonth: number | null = null;

  if (hasYear) {
    parsedYear = parseInt(yearParam!, 10);
    if (isNaN(parsedYear)) {
      return NextResponse.json(
        { error: "Parameter year harus berupa angka tahun yang valid." },
        { status: 400 }
      );
    }
  }

  if (hasMonth) {
    // Parameter month adalah 0-indexed: 0 = Januari, ..., 11 = Desember
    parsedMonth = parseInt(monthParam!, 10);
    if (isNaN(parsedMonth) || parsedMonth < 0 || parsedMonth > 11) {
      return NextResponse.json(
        { error: "Parameter month harus antara 0 (Januari) dan 11 (Desember)." },
        { status: 400 }
      );
    }
  }

  if (parsedYear !== null && parsedMonth !== null) {
    // Filter 1 bulan spesifik (month 0-indexed)
    dateFilter = {
      gte: new Date(parsedYear, parsedMonth, 1, 0, 0, 0, 0),
      lte: new Date(parsedYear, parsedMonth + 1, 0, 23, 59, 59, 999),
    };
  } else if (parsedYear !== null && parsedMonth === null) {
    // Filter 1 tahun penuh jika hanya year yang diberikan
    dateFilter = {
      gte: new Date(parsedYear, 0, 1, 0, 0, 0, 0),
      lte: new Date(parsedYear, 11, 31, 23, 59, 59, 999),
    };
  } else if (parsedYear === null && parsedMonth !== null) {
    const currentYear = new Date().getFullYear();
    parsedYear = currentYear;
    dateFilter = {
      gte: new Date(currentYear, parsedMonth, 1, 0, 0, 0, 0),
      lte: new Date(currentYear, parsedMonth + 1, 0, 23, 59, 59, 999),
    };
  }

  const limit =
    limitParam !== null && limitParam.trim() !== ""
      ? Math.min(500, Math.max(1, parseInt(limitParam, 10) || 50))
      : 50;
  const offset =
    offsetParam !== null && offsetParam.trim() !== ""
      ? Math.max(0, parseInt(offsetParam, 10) || 0)
      : 0;

  const whereClause = {
    kategoriNeraca: kategori.kategoriNeraca,
    kategoriTujuan: kategori.nama,
    ...(dateFilter ? { tanggal: dateFilter } : {}),
  };

  const [rows, totalCount, aggByPosisi] = await Promise.all([
    prisma.jurnalNeraca.findMany({
      where: whereClause,
      orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
      take: limit,
      skip: offset,
    }),
    prisma.jurnalNeraca.count({ where: whereClause }),
    prisma.jurnalNeraca.groupBy({
      by: ["posisi"],
      _sum: { nominal: true },
      where: whereClause,
    }),
  ]);

  let totalDebit = 0;
  let totalKredit = 0;
  for (const g of aggByPosisi) {
    const val = Number(g._sum.nominal ?? 0);
    if (g.posisi === "DEBIT") totalDebit += val;
    if (g.posisi === "KREDIT") totalKredit += val;
  }

  const saldo = calculateSaldoByNormal(kategori.saldoNormal, totalDebit, totalKredit);
  const saldoNeraca = calculateSaldoKategori(
    kategori.kategoriNeraca,
    totalDebit,
    totalKredit,
    kategori.saldoNormal
  );

  const transaksi: RincianTransaksiItem[] = rows.map((r) => ({
    id: r.id,
    tanggal: r.tanggal,
    deskripsi: r.deskripsi,
    nominal: Number(r.nominal),
    posisi: r.posisi,
    sumber: r.sumber,
    jenisEfek: r.jenisEfek,
  }));

  if (!includeReferensi) {
    return NextResponse.json({
      kategori: {
        id: kategori.id,
        nama: kategori.nama,
        kategoriNeraca: kategori.kategoriNeraca,
        saldoNormal: kategori.saldoNormal,
        isSistem: kategori.isSistem,
        aktif: kategori.isActive,
      },
      period: {
        year: parsedYear,
        month: parsedMonth,
        isCumulative: !dateFilter,
      },
      pagination: {
        limit,
        offset,
        total: totalCount,
      },
      ringkasan: {
        totalDebit,
        totalKredit,
        saldoNormal: kategori.saldoNormal,
        saldo,
        saldoNeraca,
      },
      transaksi,
    });
  }

  // ── Jika includeReferensi=true, gabungkan juga data acuan / transaksi historis ──
  const extraItems: RincianTransaksiItem[] = [];
  let extraDebit = 0;
  let extraKredit = 0;
  const targetCutoff = dateFilter?.lte ?? new Date();
  const namaLower = kategori.nama.trim().toLowerCase();

  if (namaLower === "kas berjalan") {
    // Transaksi Pemasukan & Pengeluaran historis yang belum memiliki entri JurnalNeraca
    const [histPem, histPeng] = await Promise.all([
      prisma.pemasukan.findMany({
        where: {
          jurnalNeraca: { none: {} },
          ...(dateFilter ? { tanggal: dateFilter } : {}),
        },
        orderBy: { tanggal: "desc" },
      }),
      prisma.pengeluaran.findMany({
        where: {
          jurnalNeraca: { none: {} },
          ...(dateFilter ? { tanggal: dateFilter } : {}),
        },
        orderBy: { tanggal: "desc" },
      }),
    ]);

    const hasUsd =
      histPem.some((p) => p.mataUang.toUpperCase() === "USD") ||
      histPeng.some((p) => p.mataUang.toUpperCase() === "USD");
    const usdRate = hasUsd ? await getExchangeRate("USD", "IDR") : 15500;

    for (const p of histPem) {
      const rate = p.mataUang.toUpperCase() === "USD" ? usdRate : 1;
      const rawNom = Number(p.diterima) > 0 ? Number(p.diterima) : Number(p.total);
      const nom = rawNom * rate;
      extraDebit += nom;
      extraItems.push({
        id: `pem-${p.id}`,
        tanggal: p.tanggal,
        deskripsi: `${p.keterangan}${p.liniBisnis ? ` (${p.liniBisnis})` : ""}`,
        nominal: nom,
        posisi: "DEBIT",
        sumber: "PEMASUKAN",
        jenisEfek: "UTAMA",
      });
    }

    for (const p of histPeng) {
      const rate = p.mataUang.toUpperCase() === "USD" ? usdRate : 1;
      const nom = Number(p.nominal) * rate;
      extraKredit += nom;
      extraItems.push({
        id: `peng-${p.id}`,
        tanggal: p.tanggal,
        deskripsi: `${p.nama}${p.kategori ? ` (${p.kategori})` : ""}`,
        nominal: nom,
        posisi: "KREDIT",
        sumber: "PENGELUARAN",
        jenisEfek: "UTAMA",
      });
    }
  } else if (namaLower === "aset tetap") {
    const allAset = await prisma.aset.findMany({
      where: dateFilter
        ? {
            OR: [
              { tahunPembelian: { lte: dateFilter.lte } },
              { tahunPembelian: null },
            ],
          }
        : undefined,
      orderBy: [{ tahunPembelian: "desc" }, { namaAset: "asc" }],
    });
    for (const a of allAset) {
      const nom = Number(a.hargaBeli);
      extraDebit += nom;
      extraItems.push({
        id: `aset-${a.id}`,
        tanggal: a.tahunPembelian ?? a.createdAt,
        deskripsi: `[Acuan Aset] ${a.namaAset}${a.kode ? ` (${a.kode})` : ""}${a.lokasi ? ` — ${a.lokasi}` : ""}`,
        nominal: nom,
        posisi: "DEBIT",
        sumber: "SALDO_AWAL",
        jenisEfek: "UTAMA",
      });
    }
  } else if (namaLower === "akumulasi penyusutan aset tetap") {
    const allAset = await prisma.aset.findMany({
      orderBy: [{ tahunPembelian: "desc" }, { namaAset: "asc" }],
    });
    for (const a of allAset) {
      const dep = hitungDepresiasiAset(
        {
          id: a.id,
          namaAset: a.namaAset,
          kode: a.kode,
          spesifikasi: a.spesifikasi,
          lokasi: a.lokasi,
          hargaBeli: Number(a.hargaBeli),
          nilaiResidu: a.nilaiResidu ? Number(a.nilaiResidu) : null,
          umurEkonomisThn: a.umurEkonomisThn,
          tahunPembelian: a.tahunPembelian,
          keterangan: a.keterangan,
        },
        targetCutoff
      );
      if (dep.akumulasiDepresiasi > 0) {
        extraKredit += dep.akumulasiDepresiasi;
        extraItems.push({
          id: `dep-${a.id}`,
          tanggal: a.tahunPembelian ?? a.createdAt,
          deskripsi: `Penyusutan: ${a.namaAset} (${dep.bulanTerpakai} bln terpakai)`,
          nominal: dep.akumulasiDepresiasi,
          posisi: "KREDIT",
          sumber: "SALDO_AWAL",
          jenisEfek: "SEKUNDER",
        });
      }
    }
  } else if (kategori.kategoriNeraca === "LIABILITAS") {
    // Cocokkan dengan tabel Liabilitas acuan berdasarkan nama kategori (atau tampilkan Hutang Operasional/Pajak di Hutang Usaha bila sesuai)
    const allLia = await prisma.liabilitas.findMany({
      where: {
        sisa: { gt: 0 },
        ...(dateFilter ? { tanggal: { lte: dateFilter.lte } } : {}),
      },
      orderBy: { tanggal: "desc" },
    });
    const hasUsd = allLia.some((l) => l.mataUang.toUpperCase() === "USD");
    const usdRate = hasUsd ? await getExchangeRate("USD", "IDR") : 15500;

    for (const l of allLia) {
      const katLia = l.kategori.trim().toLowerCase();
      const isMatch =
        katLia === namaLower ||
        (namaLower === "hutang usaha" &&
          katLia !== "hutang bank" &&
          katLia !== "hutang perorangan" &&
          ["hutang usaha", "hutang operasional", "hutang pajak", "lainnya"].includes(katLia));
      if (isMatch) {
        const rate = l.mataUang.toUpperCase() === "USD" ? usdRate : 1;
        const nom = Number(l.sisa) * rate;
        extraKredit += nom;
        extraItems.push({
          id: `lia-${l.id}`,
          tanggal: l.tanggal,
          deskripsi: `[Acuan Liabilitas] ${l.nama}${l.pihakPemberi ? ` — ${l.pihakPemberi}` : ""} (${l.kategori})`,
          nominal: nom,
          posisi: "KREDIT",
          sumber: "SALDO_AWAL",
          jenisEfek: "UTAMA",
        });
      }
    }
  } else if (namaLower === "modal pemilik") {
    const [allAset, allLia] = await Promise.all([
      prisma.aset.findMany(),
      prisma.liabilitas.findMany({ where: { sisa: { gt: 0 } } }),
    ]);
    const hasUsd = allLia.some((l) => l.mataUang.toUpperCase() === "USD");
    const usdRate = hasUsd ? await getExchangeRate("USD", "IDR") : 15500;

    let nilaiBukuAset = 0;
    for (const a of allAset) {
      const dep = hitungDepresiasiAset(
        {
          id: a.id,
          namaAset: a.namaAset,
          kode: a.kode,
          spesifikasi: a.spesifikasi,
          lokasi: a.lokasi,
          hargaBeli: Number(a.hargaBeli),
          nilaiResidu: a.nilaiResidu ? Number(a.nilaiResidu) : null,
          umurEkonomisThn: a.umurEkonomisThn,
          tahunPembelian: a.tahunPembelian,
          keterangan: a.keterangan,
        },
        targetCutoff
      );
      nilaiBukuAset += dep.nilaiBuku;
    }

    let totalLia = 0;
    for (const l of allLia) {
      const rate = l.mataUang.toUpperCase() === "USD" ? usdRate : 1;
      totalLia += Number(l.sisa) * rate;
    }

    const modalAwalAcuan = nilaiBukuAset - totalLia;
    if (modalAwalAcuan !== 0) {
      if (modalAwalAcuan >= 0) {
        extraKredit += modalAwalAcuan;
        extraItems.push({
          id: "modal-awal-acuan",
          tanggal: targetCutoff,
          deskripsi:
            "[Saldo Awal Acuan] Selisih Nilai Buku Aset Acuan dikurangi Sisa Liabilitas Acuan",
          nominal: modalAwalAcuan,
          posisi: "KREDIT",
          sumber: "SALDO_AWAL",
          jenisEfek: "UTAMA",
        });
      } else {
        extraDebit += Math.abs(modalAwalAcuan);
        extraItems.push({
          id: "modal-awal-acuan",
          tanggal: targetCutoff,
          deskripsi:
            "[Saldo Awal Acuan] Defisit Awal (Sisa Liabilitas Acuan melebihi Nilai Buku Aset Acuan)",
          nominal: Math.abs(modalAwalAcuan),
          posisi: "DEBIT",
          sumber: "SALDO_AWAL",
          jenisEfek: "UTAMA",
        });
      }
    }
  } else if (isReadOnlyLabaBerjalanName(namaLower)) {
    // Laba (Rugi) Berjalan: rincian pendapatan operasional vs beban operasional
    const jurnalSekunder = await prisma.jurnalNeraca.findMany({
      where: {
        jenisEfek: "SEKUNDER",
        ...(dateFilter ? { tanggal: dateFilter } : {}),
      },
      select: { pemasukanId: true, pengeluaranId: true },
    });
    const excludedPemIds = jurnalSekunder
      .map((j) => j.pemasukanId)
      .filter((x): x is string => Boolean(x));
    const excludedPengIds = jurnalSekunder
      .map((j) => j.pengeluaranId)
      .filter((x): x is string => Boolean(x));

    const [opPem, opPeng] = await Promise.all([
      prisma.pemasukan.findMany({
        where: {
          ...(dateFilter ? { tanggal: dateFilter } : {}),
          ...(excludedPemIds.length > 0 ? { id: { notIn: excludedPemIds } } : {}),
        },
        orderBy: { tanggal: "desc" },
      }),
      prisma.pengeluaran.findMany({
        where: {
          ...(dateFilter ? { tanggal: dateFilter } : {}),
          ...(excludedPengIds.length > 0 ? { id: { notIn: excludedPengIds } } : {}),
        },
        orderBy: { tanggal: "desc" },
      }),
    ]);

    const hasUsd =
      opPem.some((p) => p.mataUang.toUpperCase() === "USD") ||
      opPeng.some((p) => p.mataUang.toUpperCase() === "USD");
    const usdRate = hasUsd ? await getExchangeRate("USD", "IDR") : 15500;

    for (const p of opPem) {
      const rate = p.mataUang.toUpperCase() === "USD" ? usdRate : 1;
      const rawNom = Number(p.diterima) > 0 ? Number(p.diterima) : Number(p.total);
      const nom = rawNom * rate;
      extraKredit += nom;
      extraItems.push({
        id: `laba-pem-${p.id}`,
        tanggal: p.tanggal,
        deskripsi: `[Pendapatan] ${p.keterangan}${p.liniBisnis ? ` (${p.liniBisnis})` : ""}`,
        nominal: nom,
        posisi: "KREDIT",
        sumber: "PEMASUKAN",
        jenisEfek: "UTAMA",
      });
    }

    for (const p of opPeng) {
      const rate = p.mataUang.toUpperCase() === "USD" ? usdRate : 1;
      const nom = Number(p.nominal) * rate;
      extraDebit += nom;
      extraItems.push({
        id: `laba-peng-${p.id}`,
        tanggal: p.tanggal,
        deskripsi: `[Beban] ${p.nama}${p.kategori ? ` (${p.kategori})` : ""}`,
        nominal: nom,
        posisi: "DEBIT",
        sumber: "PENGELUARAN",
        jenisEfek: "UTAMA",
      });
    }
  }

  const allJurnalRows = await prisma.jurnalNeraca.findMany({
    where: whereClause,
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
  });

  const combinedAll: RincianTransaksiItem[] = [
    ...allJurnalRows.map((r) => ({
      id: r.id,
      tanggal: r.tanggal,
      deskripsi: r.deskripsi,
      nominal: Number(r.nominal),
      posisi: r.posisi,
      sumber: r.sumber,
      jenisEfek: r.jenisEfek,
    })),
    ...extraItems,
  ].sort(
    (a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime()
  );

  const combinedDebit = totalDebit + extraDebit;
  const combinedKredit = totalKredit + extraKredit;
  const combinedSaldo = calculateSaldoByNormal(
    kategori.saldoNormal,
    combinedDebit,
    combinedKredit
  );
  const combinedSaldoNeraca = calculateSaldoKategori(
    kategori.kategoriNeraca,
    combinedDebit,
    combinedKredit,
    kategori.saldoNormal
  );

  const pagedCombined = combinedAll.slice(offset, offset + limit);

  return NextResponse.json({
    kategori: {
      id: kategori.id,
      nama: kategori.nama,
      kategoriNeraca: kategori.kategoriNeraca,
      saldoNormal: kategori.saldoNormal,
      isSistem: kategori.isSistem,
      aktif: kategori.isActive,
    },
    period: {
      year: parsedYear,
      month: parsedMonth,
      isCumulative: !dateFilter,
    },
    pagination: {
      limit,
      offset,
      total: combinedAll.length,
    },
    ringkasan: {
      totalDebit: combinedDebit,
      totalKredit: combinedKredit,
      saldoNormal: kategori.saldoNormal,
      saldo: combinedSaldo,
      saldoNeraca: combinedSaldoNeraca,
    },
    transaksi: pagedCombined,
  });
}

function isReadOnlyLabaBerjalanName(namaLower: string): boolean {
  return namaLower === "laba (rugi) berjalan" || namaLower === "laba berjalan";
}

/**
 * POST /api/kategori-tujuan/[id]/transaksi
 * Mencatat jurnal penyesuaian (sumber = ADJUSTMENT) pada kategori tujuan
 * (misal: Laba (Rugi) Berjalan diadjust, penyesuaian Modal Pemilik, atau kategori lainnya).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const kategori = await prisma.kategoriTujuan.findUnique({ where: { id } });
    if (!kategori) {
      return NextResponse.json(
        { error: "Kategori Tujuan tidak ditemukan." },
        { status: 404 }
      );
    }

    const body = await req.json();
    const { deskripsi, nominal, posisi, tanggal } = body;

    const parsedNominal = Number(nominal);
    if (!parsedNominal || isNaN(parsedNominal) || parsedNominal <= 0) {
      return NextResponse.json(
        { error: "Nominal penyesuaian harus berupa angka positif (> 0)." },
        { status: 400 }
      );
    }

    const validPosisi: PosisiMutasi =
      posisi === "DEBIT" || posisi === "KREDIT"
        ? posisi
        : kategori.saldoNormal;

    const entryDate = tanggal ? new Date(tanggal) : new Date();
    const cleanDesc =
      typeof deskripsi === "string" && deskripsi.trim()
        ? deskripsi.trim()
        : `[Adjustment] Penyesuaian ${kategori.nama}`;

    const created = await prisma.jurnalNeraca.create({
      data: {
        tanggal: entryDate,
        kategoriNeraca: kategori.kategoriNeraca,
        kategoriTujuan: kategori.nama,
        nominal: parsedNominal,
        posisi: validPosisi,
        jenisEfek: "UTAMA",
        sumber: "ADJUSTMENT",
        deskripsi: cleanDesc,
      },
    });

    return NextResponse.json(
      {
        id: created.id,
        tanggal: created.tanggal,
        deskripsi: created.deskripsi,
        nominal: Number(created.nominal),
        posisi: created.posisi,
        sumber: created.sumber,
        jenisEfek: created.jenisEfek,
      },
      { status: 201 }
    );
  } catch (e) {
    console.error("[KATEGORI_TRANSAKSI_ADJUST_ERROR]", e);
    const message =
      e instanceof Error ? e.message : "Gagal menyimpan penyesuaian.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

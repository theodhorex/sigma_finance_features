import { getExchangeRate } from "@/lib/exchangeRate";
import { calcNilaiBuku } from "@/lib/depresiasi";
import { prisma } from "@/lib/prisma";
import { calculateSaldoKategori } from "@/lib/categorize";


/**
 * Laba Ditahan = akumulasi laba (pendapatan - beban) transaksi operasional SEBELUM awal bulan terpilih.
 * Dihitung dari jurnal (efek UTAMA transaksi tanpa efek SEKUNDER), sehingga selalu selaras dengan
 * saldo Kas Berjalan di JurnalNeraca. Jurnal SALDO_AWAL / ADJUSTMENT tidak ikut dihitung.
 */
export async function hitungLabaDitahan(awalBulan: Date): Promise<number> {
  const operasional = ["PEMASUKAN", "PENGELUARAN"] as const;
  const sekunder = await prisma.jurnalNeraca.findMany({
    where: { jenisEfek: "SEKUNDER", sumber: { in: [...operasional] }, tanggal: { lt: awalBulan } },
    select: { pemasukanId: true, pengeluaranId: true },
  });
  const exPemasukan = sekunder.map((j) => j.pemasukanId).filter((id): id is string => Boolean(id));
  const exPengeluaran = sekunder.map((j) => j.pengeluaranId).filter((id): id is string => Boolean(id));

  const agg = await prisma.jurnalNeraca.groupBy({
    by: ["sumber", "posisi"],
    _sum: { nominal: true },
    where: {
      jenisEfek: "UTAMA",
      sumber: { in: [...operasional] },
      tanggal: { lt: awalBulan },
      ...(exPemasukan.length > 0 ? { OR: [{ pemasukanId: null }, { pemasukanId: { notIn: exPemasukan } }] } : {}),
      ...(exPengeluaran.length > 0
        ? { AND: [{ OR: [{ pengeluaranId: null }, { pengeluaranId: { notIn: exPengeluaran } }] }] }
        : {}),
    },
  });
  return agg.reduce((s, g) => s + Number(g._sum.nominal ?? 0) * (g.posisi === "DEBIT" ? 1 : -1), 0);
}

export async function buildLaporan(year: number, month: number, entitas: string) {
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

  // ── Pendapatan (Pemasukan) & Beban (Pengeluaran) ────────
  // Transaksi yang ber-rule MENAMBAH_KATEGORI_LAIN / MENGURANGI_KATEGORI_LAIN ke LIABILITAS, EKUITAS, atau ASET
  // (misal: pinjaman bank, setor modal, beli aset tetap, bayar pokok hutang, prive) memiliki efek sekunder di JurnalNeraca.
  // Transaksi ini adalah mutasi neraca, BUKAN pendapatan maupun beban operasional.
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

  // ── Pendapatan (Pemasukan) ────────────────────────────
  const pemasukanWhere: Record<string, unknown> = { tanggal: range };
  if (keyword) pemasukanWhere.liniBisnis = { contains: keyword };
  if (excludedPemasukanIds.length > 0) {
    pemasukanWhere.id = { notIn: excludedPemasukanIds };
  }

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
  if (excludedPengeluaranIds.length > 0) {
    pengeluaranWhere.id = { notIn: excludedPengeluaranIds };
  }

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


  // ── Agregasi JurnalNeraca (Rumus saldo memakai saldoNormal dari tabel KategoriTujuan) ──
  const [jurnalAgg, kategoriTujuanRows] = await Promise.all([
    prisma.jurnalNeraca.groupBy({
      by: ["kategoriNeraca", "kategoriTujuan", "posisi"],
      _sum: { nominal: true },
      where: { tanggal: { lte: targetDate } },
    }),
    prisma.kategoriTujuan.findMany({
      select: { nama: true, saldoNormal: true },
    }),
  ]);

  const saldoNormalMap = new Map(
    kategoriTujuanRows.map((k) => [k.nama, k.saldoNormal])
  );

  const breakdownMap = new Map<
    string,
    { kategoriNeraca: "ASET" | "LIABILITAS" | "EKUITAS"; kategoriTujuan: string; debit: number; kredit: number; saldo: number }
  >();

  for (const row of jurnalAgg) {
    const key = `${row.kategoriNeraca}:${row.kategoriTujuan}`;
    if (!breakdownMap.has(key)) {
      breakdownMap.set(key, {
        kategoriNeraca: row.kategoriNeraca,
        kategoriTujuan: row.kategoriTujuan,
        debit: 0,
        kredit: 0,
        saldo: 0,
      });
    }
    const item = breakdownMap.get(key)!;
    const nom = Number(row._sum.nominal || 0);
    if (row.posisi === "DEBIT") {
      item.debit += nom;
    } else if (row.posisi === "KREDIT") {
      item.kredit += nom;
    }
    const saldoNormal = saldoNormalMap.get(item.kategoriTujuan);
    item.saldo = calculateSaldoKategori(
      item.kategoriNeraca,
      item.debit,
      item.kredit,
      saldoNormal
    );
  }

  // Kas Berjalan di bawah ASET
  const kasBerjalanItem = breakdownMap.get("ASET:Kas Berjalan");
  const nominalKasBerjalan = kasBerjalanItem ? kasBerjalanItem.saldo : 0;

  // ── Breakdown Aset dari JurnalNeraca ────
  const asetDariJurnal = Array.from(breakdownMap.values())
    .filter((b) => b.kategoriNeraca === "ASET")
    .map((b) => ({
      kategoriTujuan: b.kategoriTujuan,
      debit: b.debit,
      kredit: b.kredit,
      saldo: b.saldo,
    }));
  const totalAsetDariJurnal = asetDariJurnal.reduce((s, a) => s + a.saldo, 0);

  // Sumber tunggal neraca = JurnalNeraca (saldo awal aset masuk lewat jurnal SALDO_AWAL).
  // Tabel Aset hanya dipakai sebagai lampiran rincian (asetDetail).
  const totalAset = totalAsetDariJurnal;

  // ── Liabilitas (Kewajiban aktif per akhir periode dari model Liabilitas eksisting) ────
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

  // ── Breakdown Liabilitas dari JurnalNeraca ────
  const liabilitasDariJurnal = Array.from(breakdownMap.values())
    .filter((b) => b.kategoriNeraca === "LIABILITAS")
    .map((b) => ({
      kategoriTujuan: b.kategoriTujuan,
      debit: b.debit,
      kredit: b.kredit,
      saldo: b.saldo,
    }));
  const totalLiabilitasDariJurnal = liabilitasDariJurnal.reduce((s, l) => s + l.saldo, 0);

  // Sumber tunggal = JurnalNeraca; liabilitasDetail hanya lampiran rincian.
  const totalLiabilitas = totalLiabilitasDariJurnal;

  // ── Breakdown Ekuitas dari JurnalNeraca ────
  const ekuitasDariJurnal = Array.from(breakdownMap.values())
    .filter((b) => b.kategoriNeraca === "EKUITAS")
    .map((b) => ({
      kategoriTujuan: b.kategoriTujuan,
      debit: b.debit,
      kredit: b.kredit,
      saldo: b.saldo,
    }));
  const totalEkuitasDariJurnal = ekuitasDariJurnal.reduce((s, e) => s + e.saldo, 0);

  // Modal Pemilik sudah memuat jurnal penyeimbang saldo awal (SALDO_AWAL).
  const modalPemilik = totalEkuitasDariJurnal;
  const labaDitahan = await hitungLabaDitahan(new Date(year, month, 1));
  const totalEkuitas = modalPemilik + labaDitahan + labaBersih;
  const totalPasiva = totalLiabilitas + totalEkuitas;
  const isBalanced = Math.abs(totalAset - totalPasiva) < 0.01;

  return {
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
      aset: {
        asetLancar: {
          kasBerjalan: nominalKasBerjalan,
        },
        asetTetap: asetDetail,
        asetDariJurnal,
        totalAsetDariJurnal,
        totalAset,
      },
      totalAset,
      asetDariJurnal,
      totalAsetDariJurnal,
      liabilitas: liabilitasDetail,
      totalLiabilitas,
      liabilitasDariJurnal,
      totalLiabilitasDariJurnal,
      ekuitas: {
        modalPemilik,
        labaDitahan,
        labaRugiBerjalan: labaBersih,
        total: totalEkuitas,
      },
      ekuitasDariJurnal,
      totalEkuitasDariJurnal,
      totalPasiva,
      isBalanced,
    },
  };
}

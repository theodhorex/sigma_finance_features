import { randomUUID } from "node:crypto";
import { LiabilitasStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isoDate } from "./dates";
import { getUsdIdrRate, toIdr } from "./kurs";
import { toCsv, type Sel } from "./csv";
import { AKUN } from "./jurnal";
import type {
  BayarLiabilitasInput,
  BayarLiabilitasResult,
  LiabilitasListResult,
  LiabilitasOptions,
  LiabilitasQueryParams,
  LiabilitasRow,
  SuggestLiabilitasParams,
} from "@/lib/types/liabilitas";

export class LiabilitasError extends Error {
  constructor(message: string, public statusCode: number = 400) {
    super(message);
    this.name = "LiabilitasError";
  }
}

/** Validasi dan normalisasi parameter paginasi (page >= 1, limit 1..100). */
export function clampPagination(page?: number, limit?: number): { page: number; limit: number; skip: number } {
  const validPage = Number.isFinite(page) && (page as number) >= 1 ? Math.floor(page as number) : 1;
  const validLimit = Number.isFinite(limit)
    ? Math.min(100, Math.max(1, Math.floor(limit as number)))
    : 25;
  const skip = (validPage - 1) * validLimit;
  return { page: validPage, limit: validLimit, skip };
}

/** Validasi dan normalisasi filter bulan (1-12) dan tahun (2000-2100). */
export function clampMonthYear(
  month?: number,
  year?: number,
  now: Date = new Date()
): { month: number; year: number } {
  const defaultMonth = now.getUTCMonth() + 1;
  const defaultYear = now.getUTCFullYear();

  const validMonth = Number.isFinite(month)
    ? Math.min(12, Math.max(1, Math.floor(month as number)))
    : defaultMonth;

  const validYear = Number.isFinite(year)
    ? Math.min(2100, Math.max(2000, Math.floor(year as number)))
    : defaultYear;

  return { month: validMonth, year: validYear };
}

/** Hitung sisa dan konversi mata uang untuk satu baris liabilitas. */
export function calculateRowAmounts(
  row: { nominal: unknown; terbayar: unknown; mataUang: string },
  usdRate: number
): {
  nominal: number;
  terbayar: number;
  sisa: number;
  nominalIdr: number;
  terbayarIdr: number;
  sisaIdr: number;
} {
  const nominal = Number(row.nominal || 0);
  const terbayar = Number(row.terbayar || 0);
  const sisa = Math.max(0, nominal - terbayar);

  const nominalIdr = Math.round(toIdr(nominal, row.mataUang, usdRate));
  const terbayarIdr = Math.round(toIdr(terbayar, row.mataUang, usdRate));
  const sisaIdr = Math.round(toIdr(sisa, row.mataUang, usdRate));

  return {
    nominal,
    terbayar,
    sisa,
    nominalIdr,
    terbayarIdr,
    sisaIdr,
  };
}

/** Agregasi total pokok hutang, terbayar, dan sisa dalam IDR per grup mata uang. */
export function aggregateTotals(
  groups: Array<{ mataUang: string; _sum: { nominal: number | null; terbayar: number | null } }>,
  usdRate: number
): {
  totalNominal: number;
  totalTerbayar: number;
  totalSisa: number;
} {
  let totalNominal = 0;
  let totalTerbayar = 0;

  for (const g of groups) {
    const nom = Number(g._sum.nominal || 0);
    const ter = Number(g._sum.terbayar || 0);
    totalNominal += toIdr(nom, g.mataUang, usdRate);
    totalTerbayar += toIdr(ter, g.mataUang, usdRate);
  }

  const roundedNominal = Math.round(totalNominal);
  const roundedTerbayar = Math.round(totalTerbayar);
  const totalSisa = Math.max(0, roundedNominal - roundedTerbayar);

  return {
    totalNominal: roundedNominal,
    totalTerbayar: roundedTerbayar,
    totalSisa,
  };
}

/** Validasi nominal pembayaran hutang terhadap sisa kewajiban. */
export function validateBayarLiabilitas(
  liabilitas: { nominal: unknown; terbayar: unknown },
  bayarNominal: number
): {
  currentSisa: number;
  newTerbayar: number;
  newSisa: number;
  newStatus: LiabilitasStatus;
} {
  const amount = Number(bayarNominal);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new LiabilitasError("Nominal pembayaran harus berupa angka positif lebih dari 0.", 400);
  }

  const nominal = Number(liabilitas.nominal || 0);
  const terbayar = Number(liabilitas.terbayar || 0);
  const currentSisa = Math.max(0, nominal - terbayar);

  if (amount > currentSisa + 0.0001) {
    throw new LiabilitasError(
      `Nominal pembayaran (${amount.toLocaleString()}) melebihi sisa hutang saat ini (${currentSisa.toLocaleString()}).`,
      400
    );
  }

  const newTerbayar = terbayar + amount;
  const newSisa = Math.max(0, currentSisa - amount);
  const newStatus: LiabilitasStatus = newSisa <= 0.0001 ? LiabilitasStatus.LUNAS : LiabilitasStatus.SEBAGIAN;

  return {
    currentSisa,
    newTerbayar,
    newSisa,
    newStatus,
  };
}

/** Mengambil daftar liabilitas berhalaman, ringkasan IDR, dan opsi filter. */
export async function getLiabilitasList({
  mode = "OUTSTANDING",
  month,
  year,
  page,
  limit,
  q,
  kategori,
  status,
}: LiabilitasQueryParams): Promise<LiabilitasListResult> {
  const { month: m, year: y } = clampMonthYear(month, year);
  const { page: p, limit: l, skip } = clampPagination(page, limit);

  const startDate = new Date(Date.UTC(y, m - 1, 1));
  const endDate = new Date(Date.UTC(y, m, 1));

  const where: Prisma.LiabilitasWhereInput = {};

  if (mode === "ORIGINATION") {
    where.tanggal = { gte: startDate, lt: endDate };
  } else {
    // Mode OUTSTANDING (default) - Hutang aktif per akhir periode
    where.tanggal = { lt: endDate };
    if (!status) {
      where.status = { not: LiabilitasStatus.LUNAS };
    }
  }

  if (status && Object.values(LiabilitasStatus).includes(status as LiabilitasStatus)) {
    where.status = status as LiabilitasStatus;
  }

  if (kategori?.trim()) {
    where.kategori = kategori.trim();
  }

  if (q?.trim()) {
    const query = q.trim();
    where.OR = [
      { nama: { contains: query } },
      { pihakPemberi: { contains: query } },
      { catatan: { contains: query } },
      { kategori: { contains: query } },
    ];
  }

  const usdRate = await getUsdIdrRate();

  const [rows, total, agg, allKategori] = await Promise.all([
    prisma.liabilitas.findMany({
      where,
      orderBy: [
        { status: "asc" },
        { tanggal: "desc" },
        { id: "asc" },
      ],
      skip,
      take: l,
    }),
    prisma.liabilitas.count({ where }),
    prisma.liabilitas.groupBy({
      by: ["mataUang"],
      _sum: { nominal: true, terbayar: true },
      where,
    }),
    prisma.liabilitas.findMany({
      select: { kategori: true },
      distinct: ["kategori"],
      orderBy: { kategori: "asc" },
    }),
  ]);

  const convertedRows: LiabilitasRow[] = rows.map((r) => {
    const amounts = calculateRowAmounts(
      { nominal: r.nominal, terbayar: r.terbayar, mataUang: r.mataUang },
      usdRate
    );
    return {
      id: r.id,
      tanggal: isoDate(r.tanggal),
      nama: r.nama,
      kategori: r.kategori,
      pihakPemberi: r.pihakPemberi,
      noReferensi: r.noReferensi,
      jatuhTempo: r.jatuhTempo ? isoDate(r.jatuhTempo) : null,
      nominal: amounts.nominal,
      terbayar: amounts.terbayar,
      sisa: amounts.sisa,
      nominalIdr: amounts.nominalIdr,
      terbayarIdr: amounts.terbayarIdr,
      sisaIdr: amounts.sisaIdr,
      bungaPersen: r.bungaPersen ? Number(r.bungaPersen) : null,
      mataUang: r.mataUang,
      status: r.status,
      catatan: r.catatan,
    };
  });

  const totals = aggregateTotals(
    agg.map((g) => ({
      mataUang: g.mataUang,
      _sum: {
        nominal: g._sum.nominal ? Number(g._sum.nominal) : null,
        terbayar: g._sum.terbayar ? Number(g._sum.terbayar) : null,
      },
    })),
    usdRate
  );

  const options: LiabilitasOptions = {
    kategori: allKategori.map((r) => r.kategori).filter(Boolean),
    status: Object.values(LiabilitasStatus),
  };

  return {
    rows: convertedRows,
    meta: {
      mode,
      total,
      page: p,
      limit: l,
      totalPages: Math.ceil(total / l),
      totalNominal: totals.totalNominal,
      totalTerbayar: totals.totalTerbayar,
      totalSisa: totals.totalSisa,
      usdRate,
    },
    options,
  };
}

/** Memberikan saran pencarian liabilitas untuk autocomplete. */
export async function suggestLiabilitas({
  mode = "OUTSTANDING",
  month,
  year,
  q,
  kategori,
  status,
  limit = 8,
}: SuggestLiabilitasParams): Promise<string[]> {
  const query = q?.trim();
  if (!query) return [];

  const takeLimit = Math.min(Math.max(1, limit), 20);
  const where: Prisma.LiabilitasWhereInput = {};

  if (month && year) {
    const { month: m, year: y } = clampMonthYear(month, year);
    const startDate = new Date(Date.UTC(y, m - 1, 1));
    const endDate = new Date(Date.UTC(y, m, 1));
    if (mode === "ORIGINATION") {
      where.tanggal = { gte: startDate, lt: endDate };
    } else {
      where.tanggal = { lt: endDate };
    }
  }

  if (status && Object.values(LiabilitasStatus).includes(status as LiabilitasStatus)) {
    where.status = status as LiabilitasStatus;
  }

  if (kategori?.trim()) where.kategori = kategori.trim();

  where.OR = [
    { nama: { contains: query } },
    { pihakPemberi: { contains: query } },
    { catatan: { contains: query } },
    { kategori: { contains: query } },
  ];

  const suggestions = await prisma.liabilitas.findMany({
    where,
    select: { nama: true, pihakPemberi: true, catatan: true },
    take: takeLimit * 2,
  });

  const results = new Set<string>();
  const lowerQ = query.toLowerCase();

  for (const s of suggestions) {
    if (s.nama.toLowerCase().includes(lowerQ)) results.add(s.nama);
    if (s.pihakPemberi && s.pihakPemberi.toLowerCase().includes(lowerQ)) results.add(s.pihakPemberi);
    if (s.catatan && s.catatan.toLowerCase().includes(lowerQ)) results.add(s.catatan);
    if (results.size >= takeLimit) break;
  }

  return Array.from(results).slice(0, takeLimit);
}

/** Melakukan pembayaran liabilitas (parsial atau pelunasan) dalam transaksi database. */
export async function bayarLiabilitas(
  id: string,
  input: BayarLiabilitasInput
): Promise<BayarLiabilitasResult> {
  const amount = Number(input.bayarNominal);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new LiabilitasError("Nominal pembayaran harus berupa angka positif lebih dari 0.", 400);
  }

  const payDate = input.tanggalBayar ? new Date(input.tanggalBayar) : new Date();
  if (isNaN(payDate.getTime())) {
    throw new LiabilitasError("Tanggal bayar tidak valid.", 400);
  }

  const result = await prisma.$transaction(async (tx) => {
    // SELECT ... FOR UPDATE mengunci baris & membaca ulang saldo terkini di dalam transaksi
    // untuk mencegah race condition pada pembayaran paralel.
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        nama: string;
        kategori: string;
        nominal: Prisma.Decimal | number;
        terbayar: Prisma.Decimal | number;
        mataUang: string;
        catatan: string | null;
      }>
    >(
      Prisma.sql`SELECT id, nama, kategori, nominal, terbayar, mataUang, catatan FROM Liabilitas WHERE id = ${id} FOR UPDATE`
    );

    const liabilitas = rows[0];
    if (!liabilitas) {
      throw new LiabilitasError("Data liabilitas tidak ditemukan.", 404);
    }

    const { newTerbayar, newSisa, newStatus } = validateBayarLiabilitas(
      { nominal: liabilitas.nominal, terbayar: liabilitas.terbayar },
      input.bayarNominal
    );

    const dayStr = String(payDate.getUTCDate()).padStart(2, "0");
    const monthStr = String(payDate.getUTCMonth() + 1).padStart(2, "0");
    const yearStr = payDate.getUTCFullYear();
    const payDateFormatted = `${dayStr}/${monthStr}/${yearStr}`;

    const formattedAmount =
      liabilitas.mataUang.toUpperCase() === "USD"
        ? `$ ${input.bayarNominal.toLocaleString("en-US")}`
        : `Rp ${input.bayarNominal.toLocaleString("id-ID")}`;

    const logEntry = `[Bayar ${formattedAmount} tgl ${payDateFormatted}${
      input.catatan && input.catatan.trim() ? `: ${input.catatan.trim()}` : ""
    }]`;

    const existingCatatan = liabilitas.catatan ? liabilitas.catatan.trim() : "";
    const newCatatan = existingCatatan ? `${existingCatatan} ${logEntry}` : logEntry;

    const updated = await tx.liabilitas.update({
      where: { id },
      data: {
        terbayar: newTerbayar,
        status: newStatus,
        catatan: newCatatan,
      },
    });

    if (liabilitas.mataUang.toUpperCase() === "IDR") {
      const [ktHutang, ktKas] = await Promise.all([
        // Akun hutang harus tepat sesuai kategori liabilitas; tidak boleh jatuh ke akun hutang lain.
        tx.kategoriTujuan.findFirst({
          where: { nama: liabilitas.kategori, kategoriNeraca: "LIABILITAS" },
        }),
        tx.kategoriTujuan.findFirst({
          where: { nama: AKUN.KAS },
        }),
      ]);

      if (!ktHutang) {
        throw new LiabilitasError(`Akun neraca "${liabilitas.kategori}" tidak ditemukan, pembayaran dibatalkan.`, 422);
      }
      if (ktHutang && ktKas) {
        const grupId = randomUUID();
        const desc = `[BAYAR_LIABILITAS] Bayar ${liabilitas.nama}`;
        const roundAmount = Math.round(input.bayarNominal * 100) / 100;

        await tx.jurnalNeraca.createMany({
          data: [
            {
              id: randomUUID(),
              grupId,
              tanggal: payDate,
              kategoriTujuanId: ktHutang.id,
              nominal: roundAmount,
              posisi: "DEBIT",
              jenisEfek: "SEKUNDER",
              sumber: "ADJUSTMENT",
              deskripsi: desc,
              liabilitasId: id,
            },
            {
              id: randomUUID(),
              grupId,
              tanggal: payDate,
              kategoriTujuanId: ktKas.id,
              nominal: roundAmount,
              posisi: "KREDIT",
              jenisEfek: "UTAMA",
              sumber: "ADJUSTMENT",
              deskripsi: desc,
              liabilitasId: id,
            },
          ],
        });
      }
    }

    return { updated, newSisa };
  });

  return {
    id: result.updated.id,
    nama: result.updated.nama,
    terbayar: Number(result.updated.terbayar),
    sisa: result.newSisa,
    status: result.updated.status,
    catatan: result.updated.catatan,
  };
}

/** Ekspor daftar liabilitas ke CSV. */
export async function eksporLiabilitasCsv(params: {
  mode?: "OUTSTANDING" | "ORIGINATION";
  month?: number;
  year?: number;
  kategori?: string;
  status?: string;
  q?: string;
}): Promise<{ filename: string; body: string }> {
  const mode = params.mode || "OUTSTANDING";
  const { month: m, year: y } = clampMonthYear(params.month, params.year);
  const startDate = new Date(Date.UTC(y, m - 1, 1));
  const endDate = new Date(Date.UTC(y, m, 1));

  const where: Prisma.LiabilitasWhereInput = {};

  if (mode === "ORIGINATION") {
    where.tanggal = { gte: startDate, lt: endDate };
  } else {
    where.tanggal = { lt: endDate };
    if (!params.status) {
      where.status = { not: LiabilitasStatus.LUNAS };
    }
  }

  if (params.status && Object.values(LiabilitasStatus).includes(params.status as LiabilitasStatus)) {
    where.status = params.status as LiabilitasStatus;
  }

  if (params.kategori?.trim()) {
    where.kategori = params.kategori.trim();
  }

  if (params.q?.trim()) {
    const query = params.q.trim();
    where.OR = [
      { nama: { contains: query } },
      { pihakPemberi: { contains: query } },
      { catatan: { contains: query } },
      { kategori: { contains: query } },
    ];
  }

  const rows = await prisma.liabilitas.findMany({
    where,
    orderBy: [
      { status: "asc" },
      { tanggal: "desc" },
      { id: "asc" },
    ],
  });

  const csvRows: Sel[][] = [
    [
      "No",
      "Tanggal",
      "Nama Kewajiban",
      "Kategori",
      "Kreditor / Pihak Ketiga",
      "Jatuh Tempo",
      "Mata Uang",
      "Nominal (Pokok)",
      "Terbayar",
      "Sisa Hutang",
      "Status",
      "Catatan",
    ],
    ...rows.map((r, idx): Sel[] => {
      const nominal = Number(r.nominal);
      const terbayar = Number(r.terbayar);
      const sisa = Math.max(0, nominal - terbayar);
      return [
        idx + 1,
        isoDate(r.tanggal),
        r.nama,
        r.kategori,
        r.pihakPemberi || "-",
        r.jatuhTempo ? isoDate(r.jatuhTempo) : "-",
        r.mataUang,
        nominal,
        terbayar,
        sisa,
        r.status,
        r.catatan || "",
      ];
    }),
  ];

  const monthStr = String(m).padStart(2, "0");
  const filename = `Liabilitas_${mode}_${y}_${monthStr}.csv`;

  return {
    filename,
    body: toCsv(csvRows),
  };
}

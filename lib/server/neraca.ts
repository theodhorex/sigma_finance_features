import "server-only";
import { randomUUID } from "node:crypto";
import { NeracaKategori, PosisiMutasi, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { MONTH_NAMES } from "@/lib/format";
import { monthBounds } from "./dates";
import { AKUN } from "./jurnal";
import { saldoTampil, saldoMenurutNormal } from "./categorize";
import type {
  CreateKategoriInput,
  KategoriItem,
  NeracaPilarResult,
  PilarParam,
  TransaksiItem,
  TransaksiKategoriResult,
  UpdateKategoriInput,
} from "@/lib/types/neraca";

export class NeracaError extends Error {
  constructor(message: string, public statusCode: number = 400) {
    super(message);
    this.name = "NeracaError";
  }
}

export const SLUG_OVERRIDE: Record<string, string> = {
  "Akumulasi Penyusutan Aset Tetap": "akumulasi-penyusutan",
  "Laba (Rugi) Berjalan diadjust": "laba-berjalan",
};

/** Menghasilkan slug URL yang konsisten dengan getNavigation() di dashboard */
export function slugifyNeracaCategory(name: string): string {
  if (SLUG_OVERRIDE[name]) return SLUG_OVERRIDE[name];
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Mengonversi string pilar ke enum NeracaKategori atau null jika tidak valid */
export function parsePilar(raw: string | null | undefined): NeracaKategori | null {
  if (!raw) return null;
  const normalized = raw.trim().toUpperCase();
  if (normalized === "ASET") return NeracaKategori.ASET;
  if (normalized === "LIABILITAS") return NeracaKategori.LIABILITAS;
  if (normalized === "EKUITAS") return NeracaKategori.EKUITAS;
  return null;
}

/** Mengonversi enum NeracaKategori ke bentuk url param "aset" | "liabilitas" | "ekuitas" */
export function pilarToParam(pilar: NeracaKategori): PilarParam {
  switch (pilar) {
    case NeracaKategori.ASET:
      return "aset";
    case NeracaKategori.LIABILITAS:
      return "liabilitas";
    case NeracaKategori.EKUITAS:
      return "ekuitas";
  }
}

/** Mengonversi enum NeracaKategori ke label tampilan */
export function pilarToLabel(pilar: NeracaKategori): string {
  switch (pilar) {
    case NeracaKategori.ASET:
      return "Aset";
    case NeracaKategori.LIABILITAS:
      return "Liabilitas";
    case NeracaKategori.EKUITAS:
      return "Ekuitas";
  }
}

/** Cek apakah kategori merupakan akun sistem (tidak boleh diubah/dinonaktifkan/dihapus) */
export function isSystemCategory(nama: string, isSistem?: boolean): boolean {
  if (isSistem) return true;
  const sistemNames: string[] = Object.values(AKUN);
  return sistemNames.includes(nama.trim());
}

/** Validasi dan normalisasi paginasi */
export function clampPagination(
  page?: number,
  limit?: number,
  defaultLimit = 50
): { page: number; limit: number; skip: number } {
  const validPage = Number.isFinite(page) && (page as number) >= 1 ? Math.floor(page as number) : 1;
  const validLimit = Number.isFinite(limit)
    ? Math.min(100, Math.max(1, Math.floor(limit as number)))
    : defaultLimit;
  const skip = (validPage - 1) * validLimit;
  return { page: validPage, limit: validLimit, skip };
}

/** Validasi dan normalisasi filter bulan (1-12) dan tahun (2000-2100) */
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

interface SaldoQueryRow {
  id: string;
  nama: string;
  kategoriNeraca: NeracaKategori;
  saldoNormal: PosisiMutasi;
  isSistem: number | boolean;
  urutan: number;
  isActive: number | boolean;
  d: unknown;
  k: unknown;
  dPre: unknown;
  kPre: unknown;
}

/**
 * Mengambil daftar KategoriTujuan per pilar beserta saldo (konsisten dengan hitungNeraca)
 * dan total saldo pilar.
 */
export async function getNeracaPilar(
  pilar: string | NeracaKategori,
  options?: { month?: number; year?: number; includeInactive?: boolean }
): Promise<NeracaPilarResult> {
  const pilarEnum = typeof pilar === "string" ? parsePilar(pilar) : pilar;
  if (!pilarEnum) {
    throw new NeracaError(`Pilar "${pilar}" tidak valid. Pilih: aset, liabilitas, atau ekuitas.`, 404);
  }

  const { month, year } = clampMonthYear(options?.month, options?.year);
  const r = monthBounds(year, month);

  const activeCondition = options?.includeInactive
    ? Prisma.sql`1=1`
    : Prisma.sql`kt.isActive = 1`;

  const rows = await prisma.$queryRaw<SaldoQueryRow[]>(Prisma.sql`
    SELECT kt.id, kt.nama, kt.kategoriNeraca, kt.saldoNormal, kt.isSistem, kt.urutan, kt.isActive,
      COALESCE(SUM(CASE WHEN j.tanggal < ${r.end} AND j.posisi = 'DEBIT' THEN j.nominal END), 0) AS d,
      COALESCE(SUM(CASE WHEN j.tanggal < ${r.end} AND j.posisi = 'KREDIT' THEN j.nominal END), 0) AS k,
      COALESCE(SUM(CASE WHEN j.tanggal < ${r.start} AND j.posisi = 'DEBIT' THEN j.nominal END), 0) AS dPre,
      COALESCE(SUM(CASE WHEN j.tanggal < ${r.start} AND j.posisi = 'KREDIT' THEN j.nominal END), 0) AS kPre
    FROM KategoriTujuan kt LEFT JOIN JurnalNeraca j ON j.kategoriTujuanId = kt.id
    WHERE kt.kategoriNeraca = ${pilarEnum} AND ${activeCondition}
    GROUP BY kt.id, kt.nama, kt.kategoriNeraca, kt.saldoNormal, kt.isSistem, kt.urutan, kt.isActive
    ORDER BY kt.urutan ASC, kt.nama ASC
  `);

  const items: KategoriItem[] = [];
  let labaSebelum = 0;

  for (const row of rows) {
    const d = Number(row.d ?? 0);
    const k = Number(row.k ?? 0);
    let saldo = saldoTampil(row.kategoriNeraca, row.saldoNormal, d, k);

    if (pilarEnum === NeracaKategori.EKUITAS && row.nama === AKUN.LABA_BERJALAN) {
      labaSebelum = saldoTampil(row.kategoriNeraca, row.saldoNormal, Number(row.dPre ?? 0), Number(row.kPre ?? 0));
      saldo -= labaSebelum;
    }

    items.push({
      id: row.id,
      nama: row.nama,
      slug: slugifyNeracaCategory(row.nama),
      kategoriNeraca: row.kategoriNeraca,
      saldoNormal: row.saldoNormal,
      urutan: row.urutan,
      isActive: Boolean(row.isActive),
      isSistem: Boolean(row.isSistem),
      saldo: Math.round(saldo),
    });
  }

  // Khusus Ekuitas: Laba Ditahan mengakumulasi labaSebelum dari periode sebelumnya
  if (pilarEnum === NeracaKategori.EKUITAS && labaSebelum !== 0) {
    const ditahanItem = items.find((i) => i.nama === AKUN.LABA_DITAHAN);
    if (ditahanItem) {
      ditahanItem.saldo = Math.round(ditahanItem.saldo + labaSebelum);
    }
  }

  const total = items.reduce((sum, item) => sum + item.saldo, 0);

  return {
    pilar: pilarToParam(pilarEnum),
    kategoriNeraca: pilarEnum,
    label: pilarToLabel(pilarEnum),
    period: {
      month,
      year,
      label: `${MONTH_NAMES[month - 1]} ${year}`,
    },
    items,
    total,
  };
}

/**
 * Mencari KategoriTujuan berdasarkan ID atau slug.
 */
export async function findKategoriBySlugOrId(slugOrId: string) {
  if (!slugOrId || !slugOrId.trim()) {
    throw new NeracaError("ID atau slug kategori wajib diisi.", 400);
  }
  const cleanKey = slugOrId.trim();

  let kategori = await prisma.kategoriTujuan.findUnique({
    where: { id: cleanKey },
  });

  if (!kategori) {
    const all = await prisma.kategoriTujuan.findMany();
    kategori =
      all.find(
        (k) =>
          slugifyNeracaCategory(k.nama) === cleanKey.toLowerCase() ||
          k.nama.toLowerCase() === cleanKey.toLowerCase()
      ) ?? null;
  }

  return kategori;
}

/**
 * Mengambil satu kategori tujuan beserta saldonya.
 */
export async function getKategoriById(slugOrId: string): Promise<KategoriItem> {
  const kategori = await findKategoriBySlugOrId(slugOrId);
  if (!kategori) {
    throw new NeracaError(`Kategori "${slugOrId}" tidak ditemukan.`, 404);
  }

  const agg = await prisma.jurnalNeraca.groupBy({
    by: ["posisi"],
    _sum: { nominal: true },
    where: { kategoriTujuanId: kategori.id },
  });

  let totalDebit = 0;
  let totalKredit = 0;
  for (const g of agg) {
    const val = Number(g._sum.nominal ?? 0);
    if (g.posisi === "DEBIT") totalDebit += val;
    if (g.posisi === "KREDIT") totalKredit += val;
  }

  const saldo = saldoTampil(kategori.kategoriNeraca, kategori.saldoNormal, totalDebit, totalKredit);

  return {
    id: kategori.id,
    nama: kategori.nama,
    slug: slugifyNeracaCategory(kategori.nama),
    kategoriNeraca: kategori.kategoriNeraca,
    saldoNormal: kategori.saldoNormal,
    urutan: kategori.urutan,
    isActive: kategori.isActive,
    isSistem: kategori.isSistem,
    saldo: Math.round(saldo),
  };
}

/**
 * Mengambil rincian transaksi jurnal untuk kategori tertentu (by slug atau id).
 */
export async function getTransaksiKategori(
  slugOrId: string,
  filter?: {
    month?: number;
    year?: number;
    startDate?: string;
    endDate?: string;
    q?: string;
  },
  pagination?: {
    page?: number;
    limit?: number;
  }
): Promise<TransaksiKategoriResult> {
  const kategori = await findKategoriBySlugOrId(slugOrId);
  if (!kategori) {
    throw new NeracaError(`Kategori "${slugOrId}" tidak ditemukan.`, 404);
  }

  const hasMonth = filter?.month !== undefined && filter?.month !== null;
  const hasYear = filter?.year !== undefined && filter?.year !== null;
  const hasStart = Boolean(filter?.startDate);
  const hasEnd = Boolean(filter?.endDate);

  let dateWhere: Prisma.JurnalNeracaWhereInput = {};
  let periodMeta: { month?: number; year?: number; label?: string; isCumulative: boolean } = {
    isCumulative: true,
  };

  if (hasYear && hasMonth) {
    const { month, year } = clampMonthYear(filter?.month, filter?.year);
    const r = monthBounds(year, month);
    dateWhere = {
      tanggal: {
        gte: new Date(r.start),
        lt: new Date(r.end),
      },
    };
    periodMeta = {
      month,
      year,
      label: `${MONTH_NAMES[month - 1]} ${year}`,
      isCumulative: false,
    };
  } else if (hasYear && !hasMonth) {
    const year = Number.isFinite(filter?.year)
      ? Math.min(2100, Math.max(2000, Math.floor(filter!.year!)))
      : new Date().getFullYear();
    dateWhere = {
      tanggal: {
        gte: new Date(`${year}-01-01`),
        lt: new Date(`${year + 1}-01-01`),
      },
    };
    periodMeta = {
      year,
      label: `Tahun ${year}`,
      isCumulative: false,
    };
  } else if (hasStart || hasEnd) {
    const gte = hasStart ? new Date(filter!.startDate!) : undefined;
    const lte = hasEnd ? new Date(filter!.endDate!) : undefined;
    dateWhere = {
      tanggal: {
        ...(gte && !isNaN(gte.getTime()) ? { gte } : {}),
        ...(lte && !isNaN(lte.getTime()) ? { lte } : {}),
      },
    };
    periodMeta = {
      isCumulative: false,
    };
  }

  const searchWhere: Prisma.JurnalNeracaWhereInput = filter?.q?.trim()
    ? { deskripsi: { contains: filter.q.trim() } }
    : {};

  const whereClause: Prisma.JurnalNeracaWhereInput = {
    kategoriTujuanId: kategori.id,
    ...dateWhere,
    ...searchWhere,
  };

  const agg = await prisma.jurnalNeraca.groupBy({
    by: ["posisi"],
    _sum: { nominal: true },
    where: whereClause,
  });

  let totalDebit = 0;
  let totalKredit = 0;
  for (const g of agg) {
    const val = Number(g._sum.nominal ?? 0);
    if (g.posisi === "DEBIT") totalDebit += val;
    if (g.posisi === "KREDIT") totalKredit += val;
  }

  const saldo = saldoMenurutNormal(kategori.saldoNormal, totalDebit, totalKredit);
  const saldoNeraca = saldoTampil(kategori.kategoriNeraca, kategori.saldoNormal, totalDebit, totalKredit);

  const { page, limit, skip } = clampPagination(pagination?.page, pagination?.limit);

  const [rows, totalCount] = await Promise.all([
    prisma.jurnalNeraca.findMany({
      where: whereClause,
      orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take: limit,
      skip,
      include: {
        pemasukan: { select: { id: true, keterangan: true } },
        pengeluaran: { select: { id: true, nama: true } },
      },
    }),
    prisma.jurnalNeraca.count({ where: whereClause }),
  ]);

  const transaksi: TransaksiItem[] = rows.map((r) => {
    const nominal = Number(r.nominal);
    return {
      id: r.id,
      grupId: r.grupId,
      tanggal: r.tanggal.toISOString().slice(0, 10),
      deskripsi: r.deskripsi ?? r.pemasukan?.keterangan ?? r.pengeluaran?.nama ?? null,
      nominal,
      posisi: r.posisi,
      debit: r.posisi === "DEBIT" ? nominal : 0,
      kredit: r.posisi === "KREDIT" ? nominal : 0,
      sumber: r.sumber,
      jenisEfek: r.jenisEfek,
      sumberRef: {
        pemasukanId: r.pemasukanId,
        pengeluaranId: r.pengeluaranId,
        pindahAkunId: r.pindahAkunId,
        liabilitasId: r.liabilitasId,
        asetId: r.asetId,
        penyusutanId: r.penyusutanId,
      },
    };
  });

  return {
    kategori: {
      id: kategori.id,
      nama: kategori.nama,
      slug: slugifyNeracaCategory(kategori.nama),
      kategoriNeraca: kategori.kategoriNeraca,
      saldoNormal: kategori.saldoNormal,
      urutan: kategori.urutan,
      isActive: kategori.isActive,
      isSistem: kategori.isSistem,
    },
    period: periodMeta,
    ringkasan: {
      totalDebit: Math.round(totalDebit),
      totalKredit: Math.round(totalKredit),
      saldoNormal: kategori.saldoNormal,
      saldo: Math.round(saldo),
      saldoNeraca: Math.round(saldoNeraca),
    },
    transaksi,
    pagination: {
      page,
      limit,
      total: totalCount,
      totalPages: Math.ceil(totalCount / limit) || 1,
    },
  };
}

/**
 * Menambahkan KategoriTujuan baru.
 */
export async function createKategori(input: CreateKategoriInput): Promise<KategoriItem> {
  const cleanNama = input.nama?.trim();
  if (!cleanNama) {
    throw new NeracaError("Nama kategori tujuan wajib diisi.", 400);
  }

  const pilarEnum = typeof input.kategoriNeraca === "string" ? parsePilar(input.kategoriNeraca) : input.kategoriNeraca;
  if (!pilarEnum) {
    throw new NeracaError(
      "kategoriNeraca tidak valid. Kategori Tujuan harus berada pada salah satu pilar: ASET, LIABILITAS, atau EKUITAS.",
      400
    );
  }

  const existingAll = await prisma.kategoriTujuan.findMany({ select: { nama: true } });
  const isDuplicate = existingAll.some((k) => k.nama.toLowerCase() === cleanNama.toLowerCase());
  if (isDuplicate) {
    throw new NeracaError(`Kategori Tujuan "${cleanNama}" sudah terdaftar.`, 409);
  }

  const defaultSaldoNormal: PosisiMutasi = pilarEnum === NeracaKategori.ASET ? "DEBIT" : "KREDIT";
  const effectiveSaldoNormal: PosisiMutasi = input.saldoNormal ?? defaultSaldoNormal;
  if (effectiveSaldoNormal !== "DEBIT" && effectiveSaldoNormal !== "KREDIT") {
    throw new NeracaError("saldoNormal tidak valid. Pilih: DEBIT atau KREDIT.", 400);
  }

  let urutan = input.urutan;
  if (urutan === undefined || isNaN(urutan)) {
    const maxUrutan = await prisma.kategoriTujuan.aggregate({
      _max: { urutan: true },
      where: { kategoriNeraca: pilarEnum },
    });
    urutan = (maxUrutan._max.urutan ?? 0) + 1;
  }

  const created = await prisma.kategoriTujuan.create({
    data: {
      id: randomUUID(),
      nama: cleanNama,
      kategoriNeraca: pilarEnum,
      saldoNormal: effectiveSaldoNormal,
      urutan: Math.floor(urutan),
      isActive: input.isActive ?? true,
      isSistem: false,
    },
  });

  return {
    id: created.id,
    nama: created.nama,
    slug: slugifyNeracaCategory(created.nama),
    kategoriNeraca: created.kategoriNeraca,
    saldoNormal: created.saldoNormal,
    urutan: created.urutan,
    isActive: created.isActive,
    isSistem: created.isSistem,
    saldo: 0,
  };
}

/**
 * Memperbarui nama, urutan, atau status aktif KategoriTujuan.
 */
export async function updateKategori(id: string, input: UpdateKategoriInput): Promise<KategoriItem> {
  const existing = await findKategoriBySlugOrId(id);
  if (!existing) {
    throw new NeracaError("Kategori Tujuan tidak ditemukan.", 404);
  }

  const isSystem = isSystemCategory(existing.nama, existing.isSistem);

  if (isSystem) {
    if (input.isActive === false) {
      throw new NeracaError(`Akun sistem "${existing.nama}" tidak boleh dinonaktifkan.`, 409);
    }
    if (input.nama !== undefined && input.nama.trim().toLowerCase() !== existing.nama.toLowerCase()) {
      throw new NeracaError(`Nama akun sistem "${existing.nama}" tidak boleh diubah.`, 409);
    }
  }

  const updateData: Prisma.KategoriTujuanUpdateInput = {};

  if (input.nama !== undefined) {
    const cleanNama = input.nama.trim();
    if (!cleanNama) {
      throw new NeracaError("Nama kategori tidak boleh kosong.", 400);
    }
    if (cleanNama.toLowerCase() !== existing.nama.toLowerCase()) {
      const existingAll = await prisma.kategoriTujuan.findMany({
        where: { id: { not: existing.id } },
        select: { nama: true },
      });
      const isDuplicate = existingAll.some((k) => k.nama.toLowerCase() === cleanNama.toLowerCase());
      if (isDuplicate) {
        throw new NeracaError(`Kategori Tujuan "${cleanNama}" sudah terdaftar.`, 409);
      }
      updateData.nama = cleanNama;
    }
  }

  if (input.urutan !== undefined) {
    const parsedUrutan = typeof input.urutan === "number" ? input.urutan : parseInt(String(input.urutan), 10);
    if (isNaN(parsedUrutan)) {
      throw new NeracaError("Field urutan harus berupa angka bulat.", 400);
    }
    updateData.urutan = Math.floor(parsedUrutan);
  }

  if (input.isActive !== undefined) {
    updateData.isActive = Boolean(input.isActive);
  }

  const updated = await prisma.kategoriTujuan.update({
    where: { id: existing.id },
    data: updateData,
  });

  return getKategoriById(updated.id);
}

/**
 * Menghapus kategori tujuan jika belum pernah dipakai transaksi jurnal atau rule.
 */
export async function deleteKategori(id: string): Promise<{ success: boolean; message: string }> {
  const existing = await findKategoriBySlugOrId(id);
  if (!existing) {
    throw new NeracaError("Kategori Tujuan tidak ditemukan.", 404);
  }

  if (isSystemCategory(existing.nama, existing.isSistem)) {
    throw new NeracaError(`Akun sistem "${existing.nama}" tidak boleh dihapus.`, 409);
  }

  const [jurnalCount, ruleCount] = await Promise.all([
    prisma.jurnalNeraca.count({ where: { kategoriTujuanId: existing.id } }),
    prisma.categorizationRule.count({
      where: {
        OR: [
          { kategoriTujuanId: existing.id },
          { kategoriTujuanTerdampakId: existing.id },
        ],
      },
    }),
  ]);

  if (jurnalCount > 0) {
    throw new NeracaError(
      `Kategori "${existing.nama}" sudah dipakai dalam ${jurnalCount} transaksi jurnal sehingga tidak boleh dihapus (hanya boleh dinonaktifkan).`,
      409
    );
  }

  if (ruleCount > 0) {
    throw new NeracaError(
      `Kategori "${existing.nama}" masih terhubung dengan ${ruleCount} aturan kategorisasi sehingga tidak boleh dihapus.`,
      409
    );
  }

  await prisma.kategoriTujuan.delete({ where: { id: existing.id } });

  return {
    success: true,
    message: `Kategori "${existing.nama}" berhasil dihapus.`,
  };
}

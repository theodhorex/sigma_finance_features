import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { endOfMonth, isoDate } from "./dates";
import { getUsdIdrRate, toIdr } from "./kurs";
import { toCsv, type Sel } from "./csv";
import { AKUN, jurnalPenyusutan, postJurnal, type JurnalGroup } from "./jurnal";
import { dataSusutLengkap, jadwalPenyusutan, type AsetUntukSusut } from "./depresiasi";
import type { AkunRef } from "./types";
import type {
  AsetHistoryItem,
  AsetListResult,
  AsetQueryParams,
  AsetRow,
  AssetStatus,
  KasBerjalanItem,
  KasBerjalanQueryParams,
  KasBerjalanResult,
  PostDepresiasiResult,
  UpdateAsetInput,
} from "@/lib/types/aset";

export class AsetError extends Error {
  constructor(message: string, public statusCode: number = 400) {
    super(message);
    this.name = "AsetError";
  }
}

/** Paginasi clamp (page >= 1, limit 1..100). */
export function clampPagination(page?: number, limit?: number): { page: number; limit: number; skip: number } {
  const validPage = Number.isFinite(page) && (page as number) >= 1 ? Math.floor(page as number) : 1;
  const validLimit = Number.isFinite(limit)
    ? Math.min(100, Math.max(1, Math.floor(limit as number)))
    : 25;
  const skip = (validPage - 1) * validLimit;
  return { page: validPage, limit: validLimit, skip };
}

/**
 * Hitung kalkulasi depresiasi & nilai buku untuk satu aset.
 * Kompatibel dengan model depresiasi garis lurus Sigma Finance.
 */
export function kalkulasiAset(
  a: {
    hargaBeli: number | Prisma.Decimal;
    nilaiResidu?: number | Prisma.Decimal | null;
    umurEkonomisThn?: number | null;
    tahunPembelian?: Date | string | null;
  },
  targetDate: Date = new Date()
): {
  depresiasiTahunan: number;
  depresiasiBulanan: number;
  bulanTerpakai: number;
  akumulasiDepresiasi: number;
  nilaiBuku: number;
  persenPenyusutan: number;
  status: AssetStatus;
  isComplete: boolean;
} {
  const harga = Number(a.hargaBeli ?? 0);
  const residu = a.nilaiResidu !== null && a.nilaiResidu !== undefined ? Number(a.nilaiResidu) : null;
  const umurThn = a.umurEkonomisThn !== null && a.umurEkonomisThn !== undefined ? Number(a.umurEkonomisThn) : null;
  const tglBeli = a.tahunPembelian ? new Date(a.tahunPembelian) : null;

  const susutParam: AsetUntukSusut = {
    hargaBeli: harga,
    nilaiResidu: residu,
    umurEkonomisThn: umurThn,
    tahunPembelian: tglBeli && !isNaN(tglBeli.getTime()) ? tglBeli : null,
  };

  if (!dataSusutLengkap(susutParam) || !susutParam.tahunPembelian || residu === null || !umurThn) {
    return {
      depresiasiTahunan: 0,
      depresiasiBulanan: 0,
      bulanTerpakai: 0,
      akumulasiDepresiasi: 0,
      nilaiBuku: Math.round(harga * 100) / 100,
      persenPenyusutan: 0,
      status: "BELUM_LENGKAP",
      isComplete: false,
    };
  }

  const targetYear = targetDate.getUTCFullYear();
  const targetMonth = targetDate.getUTCMonth();
  const purchaseYear = susutParam.tahunPembelian.getUTCFullYear();
  const purchaseMonth = susutParam.tahunPembelian.getUTCMonth();

  const bulanTerpakai = (targetYear - purchaseYear) * 12 + (targetMonth - purchaseMonth) + 1;

  if (bulanTerpakai <= 0) {
    return {
      depresiasiTahunan: 0,
      depresiasiBulanan: 0,
      bulanTerpakai: 0,
      akumulasiDepresiasi: 0,
      nilaiBuku: Math.round(harga * 100) / 100,
      persenPenyusutan: 0,
      status: "BELUM_MULAI",
      isComplete: true,
    };
  }

  const dasar = Math.max(0, harga - residu);
  const umurBulanMaks = umurThn * 12;
  const depTahunan = dasar / umurThn;
  const depBulanan = dasar / umurBulanMaks;

  const bulanEfektif = Math.min(bulanTerpakai, umurBulanMaks);
  const akumulasiDepresiasi = depBulanan * bulanEfektif;
  const sisaBuku = Math.max(residu, harga - akumulasiDepresiasi);

  const persenPenyusutan = dasar > 0
    ? Math.min(100, Math.round((akumulasiDepresiasi / dasar) * 100))
    : 0;

  const status: AssetStatus = bulanTerpakai >= umurBulanMaks ? "HABIS_MANFAAT" : "AKTIF";

  return {
    depresiasiTahunan: Math.round(depTahunan * 100) / 100,
    depresiasiBulanan: Math.round(depBulanan * 100) / 100,
    bulanTerpakai,
    akumulasiDepresiasi: Math.round(akumulasiDepresiasi * 100) / 100,
    nilaiBuku: Math.round(sisaBuku * 100) / 100,
    persenPenyusutan,
    status,
    isComplete: true,
  };
}

/** Format baris model Prisma Aset menjadi AsetRow lengkap. */
function toAsetRow(
  a: {
    id: string;
    namaAset: string;
    kode: string | null;
    noSeri: string | null;
    spesifikasi: string | null;
    lokasi: string | null;
    supplier: string | null;
    hargaBeli: Prisma.Decimal | number;
    nilaiResidu: Prisma.Decimal | number | null;
    umurEkonomisThn: number | null;
    tahunPembelian: Date | null;
    keterangan: string | null;
    imageUrl: string | null;
  },
  now: Date = new Date()
): AsetRow {
  const hargaBeli = Number(a.hargaBeli);
  const nilaiResidu = a.nilaiResidu !== null ? Number(a.nilaiResidu) : null;
  const dep = kalkulasiAset(
    {
      hargaBeli,
      nilaiResidu,
      umurEkonomisThn: a.umurEkonomisThn,
      tahunPembelian: a.tahunPembelian,
    },
    now
  );

  return {
    id: a.id,
    namaAset: a.namaAset,
    kode: a.kode,
    noSeri: a.noSeri,
    spesifikasi: a.spesifikasi,
    lokasi: a.lokasi,
    supplier: a.supplier,
    hargaBeli,
    nilaiResidu,
    umurEkonomisThn: a.umurEkonomisThn,
    tahunPembelian: a.tahunPembelian ? isoDate(a.tahunPembelian) : null,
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
}

/** Dapatkan daftar aset dengan filter, nilai buku, status, ringkasan IDR, dan paginasi. */
export async function getAsetList(
  params: AsetQueryParams
): Promise<AsetListResult | { suggestions: string[] }> {
  const q = params.q?.trim() ?? "";
  const isSuggest = params.suggest === "1";

  const baseWhere: Prisma.AsetWhereInput = {};

  if (params.year && Number.isInteger(params.year)) {
    baseWhere.tahunPembelian = {
      gte: new Date(Date.UTC(params.year, 0, 1)),
      lt: new Date(Date.UTC(params.year + 1, 0, 1)),
    };
  }

  if (q) {
    baseWhere.namaAset = { contains: q };
  }

  // Autocomplete suggestions
  if (isSuggest && q) {
    const suggestions = await prisma.aset.findMany({
      where: baseWhere,
      select: { namaAset: true },
      distinct: ["namaAset"],
      orderBy: { namaAset: "asc" },
      take: 8,
    });
    return { suggestions: suggestions.map((r) => r.namaAset) };
  }

  const { page, limit, skip } = clampPagination(params.page, params.limit);

  const allAssets = await prisma.aset.findMany({
    where: baseWhere,
    orderBy: [{ namaAset: "asc" }, { kode: "asc" }, { id: "asc" }],
  });

  const now = new Date();
  let countBelumLengkap = 0;
  let countAktif = 0;
  let countHabisManfaat = 0;

  const enrichedAll: AsetRow[] = allAssets.map((a) => {
    const row = toAsetRow(a, now);
    if (row.status === "BELUM_LENGKAP") countBelumLengkap++;
    else if (row.status === "AKTIF") countAktif++;
    else if (row.status === "HABIS_MANFAAT") countHabisManfaat++;
    return row;
  });

  // Filter status tab
  let filtered = enrichedAll;
  if (params.status && params.status !== "ALL") {
    filtered = enrichedAll.filter((item) => item.status === params.status);
  }

  let totalHargaBeli = 0;
  let totalNilaiBuku = 0;
  let totalAkumulasiDepresiasi = 0;

  for (const item of filtered) {
    totalHargaBeli += item.hargaBeli;
    totalNilaiBuku += item.nilaiBuku;
    totalAkumulasiDepresiasi += item.akumulasiDepresiasi;
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const paginatedRows = filtered.slice(skip, skip + limit);

  return {
    data: paginatedRows,
    meta: {
      total,
      page,
      limit,
      totalPages,
      totalNilaiBuku: Math.round(totalNilaiBuku),
      totalHargaBeli: Math.round(totalHargaBeli),
      totalAkumulasiDepresiasi: Math.round(totalAkumulasiDepresiasi),
      counts: {
        total: enrichedAll.length,
        aktif: countAktif,
        habisManfaat: countHabisManfaat,
        belumLengkap: countBelumLengkap,
      },
    },
  };
}

/** Ambil detail aset berdasarkan ID. */
export async function getAsetById(id: string): Promise<AsetRow> {
  const aset = await prisma.aset.findUnique({ where: { id } });
  if (!aset) {
    throw new AsetError("Aset tidak ditemukan", 404);
  }
  return toAsetRow(aset);
}

/** Validasi input edit aset secara ketat & deteksi perubahan fields. */
export function validateAndDetectChanges(
  current: {
    namaAset: string;
    kode: string | null;
    noSeri: string | null;
    spesifikasi: string | null;
    lokasi: string | null;
    supplier: string | null;
    hargaBeli: number | Prisma.Decimal;
    tahunPembelian: Date | null;
    umurEkonomisThn: number | null;
    nilaiResidu: number | Prisma.Decimal | null;
    keterangan: string | null;
    imageUrl: string | null;
  },
  input: UpdateAsetInput
): {
  data: Prisma.AsetUpdateInput;
  changes: Record<string, { from: unknown; to: unknown }>;
  hasChanges: boolean;
} {
  const changes: Record<string, { from: unknown; to: unknown }> = {};

  // Validasi namaAset
  let newNamaAset = current.namaAset;
  if (input.namaAset !== undefined) {
    const val = String(input.namaAset).trim();
    if (!val) {
      throw new AsetError("Nama aset wajib diisi dan tidak boleh kosong.", 400);
    }
    newNamaAset = val;
    if (newNamaAset !== current.namaAset) {
      changes.namaAset = { from: current.namaAset, to: newNamaAset };
    }
  }

  // Validasi hargaBeli
  let newHargaBeli = Number(current.hargaBeli);
  if (input.hargaBeli !== undefined && input.hargaBeli !== null) {
    const val = Number(input.hargaBeli);
    if (!Number.isFinite(val) || val < 0) {
      throw new AsetError("Harga beli harus berupa angka valid >= 0.", 400);
    }
    newHargaBeli = Math.round(val * 100) / 100;
    if (newHargaBeli !== Number(current.hargaBeli)) {
      changes.hargaBeli = { from: Number(current.hargaBeli), to: newHargaBeli };
    }
  }

  // Validasi nilaiResidu
  let newNilaiResidu = current.nilaiResidu !== null ? Number(current.nilaiResidu) : null;
  if (input.nilaiResidu !== undefined) {
    if (input.nilaiResidu === null || (input.nilaiResidu as unknown) === "") {
      newNilaiResidu = null;
    } else {
      const val = Number(input.nilaiResidu);
      if (!Number.isFinite(val) || val < 0) {
        throw new AsetError("Nilai residu harus berupa angka valid >= 0.", 400);
      }
      if (val > newHargaBeli) {
        throw new AsetError("Nilai residu tidak boleh melebihi harga beli.", 400);
      }
      newNilaiResidu = Math.round(val * 100) / 100;
    }
    const curVal = current.nilaiResidu !== null ? Number(current.nilaiResidu) : null;
    if (newNilaiResidu !== curVal) {
      changes.nilaiResidu = { from: curVal, to: newNilaiResidu };
    }
  }

  // Validasi umurEkonomisThn
  let newUmur = current.umurEkonomisThn;
  if (input.umurEkonomisThn !== undefined) {
    if (input.umurEkonomisThn === null || (input.umurEkonomisThn as unknown) === "") {
      newUmur = null;
    } else {
      const val = Number(input.umurEkonomisThn);
      if (!Number.isInteger(val) || val <= 0) {
        throw new AsetError("Umur ekonomis harus berupa bilangan bulat positif > 0.", 400);
      }
      newUmur = val;
    }
    if (newUmur !== current.umurEkonomisThn) {
      changes.umurEkonomisThn = { from: current.umurEkonomisThn, to: newUmur };
    }
  }

  // Validasi tahunPembelian
  let newTahunBeli: Date | null = current.tahunPembelian;
  if (input.tahunPembelian !== undefined) {
    if (!input.tahunPembelian) {
      newTahunBeli = null;
    } else {
      const d = new Date(input.tahunPembelian);
      if (isNaN(d.getTime())) {
        throw new AsetError("Tanggal pembelian tidak valid.", 400);
      }
      newTahunBeli = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    }
    const curStr = current.tahunPembelian ? isoDate(current.tahunPembelian) : null;
    const newStr = newTahunBeli ? isoDate(newTahunBeli) : null;
    if (curStr !== newStr) {
      changes.tahunPembelian = { from: curStr, to: newStr };
    }
  }

  // String fields opsional
  const checkString = (
    key: "kode" | "noSeri" | "spesifikasi" | "lokasi" | "supplier" | "keterangan" | "imageUrl",
    inputVal: string | null | undefined
  ): string | null => {
    if (inputVal === undefined) return current[key];
    const normalized = inputVal ? String(inputVal).trim() : null;
    if (normalized !== current[key]) {
      changes[key] = { from: current[key], to: normalized };
    }
    return normalized;
  };

  const newKode = checkString("kode", input.kode);
  const newNoSeri = checkString("noSeri", input.noSeri);
  const newSpesifikasi = checkString("spesifikasi", input.spesifikasi);
  const newLokasi = checkString("lokasi", input.lokasi);
  const newSupplier = checkString("supplier", input.supplier);
  const newKeterangan = checkString("keterangan", input.keterangan);
  const newImageUrl = checkString("imageUrl", input.imageUrl);

  const hasChanges = Object.keys(changes).length > 0;

  return {
    data: {
      namaAset: newNamaAset,
      kode: newKode,
      noSeri: newNoSeri,
      spesifikasi: newSpesifikasi,
      lokasi: newLokasi,
      supplier: newSupplier,
      hargaBeli: newHargaBeli,
      tahunPembelian: newTahunBeli,
      umurEkonomisThn: newUmur,
      nilaiResidu: newNilaiResidu,
      keterangan: newKeterangan,
      imageUrl: newImageUrl,
    },
    changes,
    hasChanges,
  };
}

/** Update aset dan tulis AsetHistory di dalam prisma.$transaction. */
export async function updateAset(id: string, input: UpdateAsetInput): Promise<AsetRow> {
  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.aset.findUnique({ where: { id } });
    if (!current) {
      throw new AsetError("Aset tidak ditemukan", 404);
    }

    const { data, changes, hasChanges } = validateAndDetectChanges(current, input);

    const updated = await tx.aset.update({
      where: { id },
      data,
    });

    if (hasChanges) {
      await tx.asetHistory.create({
        data: {
          asetId: id,
          action: "UPDATE",
          changes: changes as unknown as Prisma.InputJsonValue,
          catatan: input.catatanEdit?.trim() || null,
        },
      });
    }

    return updated;
  });

  return toAsetRow(result);
}

/** Riwayat perubahan aset. */
export async function getAsetHistory(asetId: string): Promise<{ success: boolean; data: AsetHistoryItem[] }> {
  const aset = await prisma.aset.findUnique({ where: { id: asetId }, select: { id: true } });
  if (!aset) {
    throw new AsetError("Aset tidak ditemukan", 404);
  }

  const rows = await prisma.asetHistory.findMany({
    where: { asetId },
    orderBy: { createdAt: "desc" },
  });

  const data: AsetHistoryItem[] = rows.map((h) => {
    let parsedChanges: Record<string, { from: unknown; to: unknown }> = {};
    if (typeof h.changes === "string") {
      try {
        parsedChanges = JSON.parse(h.changes);
      } catch {
        parsedChanges = {};
      }
    } else if (h.changes && typeof h.changes === "object") {
      parsedChanges = h.changes as Record<string, { from: unknown; to: unknown }>;
    }

    return {
      id: h.id,
      asetId: h.asetId,
      action: h.action,
      changes: parsedChanges,
      catatan: h.catatan,
      createdAt: h.createdAt.toISOString(),
    };
  });

  return { success: true, data };
}

/** Kas berjalan (gabungan Pemasukan, Pengeluaran, Pindah Akun) dengan saldo berjalan. */
export async function getKasBerjalan(
  params: KasBerjalanQueryParams
): Promise<KasBerjalanResult | { suggestions: string[] }> {
  const q = params.q?.trim() ?? "";
  const isSuggest = params.suggest === "1";

  // Autocomplete mode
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

    return { suggestions: Array.from(suggestions).slice(0, 8) };
  }

  const usdRate = await getUsdIdrRate();

  let dateFilter: { gte?: Date; lt?: Date } | undefined;
  if (params.year && Number.isInteger(params.year)) {
    const y = params.year;
    if (params.month !== undefined && params.month !== null && Number.isInteger(params.month) && params.month >= 0 && params.month <= 11) {
      dateFilter = {
        gte: new Date(Date.UTC(y, params.month, 1)),
        lt: new Date(Date.UTC(y, params.month + 1, 1)),
      };
    } else {
      dateFilter = {
        gte: new Date(Date.UTC(y, 0, 1)),
        lt: new Date(Date.UTC(y + 1, 0, 1)),
      };
    }
  }

  const wherePem: Prisma.PemasukanWhereInput = {};
  const wherePeng: Prisma.PengeluaranWhereInput = {};
  const wherePindah: Prisma.PindahAkunWhereInput = {};

  if (dateFilter) {
    wherePem.tanggal = dateFilter;
    wherePeng.tanggal = dateFilter;
    wherePindah.tanggal = dateFilter;
  }

  if (params.akun?.trim()) {
    const a = params.akun.trim();
    wherePem.akunTujuan = a;
    wherePeng.sumberAkun = a;
    wherePindah.OR = [{ dariAkun: a }, { keAkun: a }];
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

  const type = params.type ?? "ALL";
  const fetchPem = type === "ALL" || type === "MASUK";
  const fetchPeng = type === "ALL" || type === "KELUAR";
  const fetchPindah = type === "ALL" || type === "MUTASI";

  const [rawPem, rawPeng, rawPindah, allAccountsRaw] = await Promise.all([
    fetchPem
      ? prisma.pemasukan.findMany({ where: wherePem, orderBy: { tanggal: "asc" } })
      : Promise.resolve([]),
    fetchPeng
      ? prisma.pengeluaran.findMany({ where: wherePeng, orderBy: { tanggal: "asc" } })
      : Promise.resolve([]),
    fetchPindah
      ? prisma.pindahAkun.findMany({ where: wherePindah, orderBy: { tanggal: "asc" } })
      : Promise.resolve([]),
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

  const items: KasBerjalanItem[] = [];

  rawPem.forEach((p) => {
    const total = Number(p.total);
    const idrAmount = Math.round(toIdr(total, p.mataUang, usdRate));
    items.push({
      id: `pem-${p.id}`,
      sourceId: p.id,
      tanggal: isoDate(p.tanggal),
      deskripsi: p.keterangan,
      kategori: p.liniBisnis || "Pemasukan",
      akun: p.akunTujuan,
      tipe: "MASUK",
      nominalMasuk: idrAmount,
      nominalKeluar: 0,
      nominalMutasi: 0,
      mataUang: p.mataUang,
      nominalAsli: total,
      status: p.status,
      catatan: p.catatan,
    });
  });

  rawPeng.forEach((p) => {
    const nom = Number(p.nominal);
    const idrAmount = Math.round(toIdr(nom, p.mataUang, usdRate));
    items.push({
      id: `peng-${p.id}`,
      sourceId: p.id,
      tanggal: isoDate(p.tanggal),
      deskripsi: p.nama,
      kategori: p.kategori || "Pengeluaran",
      akun: p.sumberAkun,
      tipe: "KELUAR",
      nominalMasuk: 0,
      nominalKeluar: idrAmount,
      nominalMutasi: 0,
      mataUang: p.mataUang,
      nominalAsli: nom,
      status: "LUNAS",
      catatan: p.catatan,
    });
  });

  rawPindah.forEach((p) => {
    const nom = Number(p.nominal);
    const idrAmount = Math.round(toIdr(nom, p.mataUangAsal, usdRate));

    let masuk = 0;
    let keluar = 0;
    if (params.akun) {
      if (p.keAkun === params.akun) masuk = idrAmount;
      if (p.dariAkun === params.akun) keluar = idrAmount;
    }

    items.push({
      id: `pindah-${p.id}`,
      sourceId: p.id,
      tanggal: isoDate(p.tanggal),
      deskripsi: p.catatan || `Transfer: ${p.dariAkun} → ${p.keAkun}`,
      kategori: "Pindah Akun (Mutasi Kas)",
      akun: `${p.dariAkun} → ${p.keAkun}`,
      tipe: "MUTASI",
      nominalMasuk: masuk,
      nominalKeluar: keluar,
      nominalMutasi: idrAmount,
      mataUang: p.mataUangAsal,
      nominalAsli: nom,
      status: "LUNAS",
      catatan: p.catatan,
    });
  });

  // Urutkan kronologis naik untuk kalkulasi saldo berjalan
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
      if (params.akun) {
        totalMasuk += item.nominalMasuk;
        totalKeluar += item.nominalKeluar;
      }
    }

    running += item.nominalMasuk - item.nominalKeluar;
    item.saldoBerjalan = running;
  });

  const netKas = totalMasuk - totalKeluar;
  const saldoAkhir = running;

  // Tampilkan urutan tanggal menurun (terbaru di atas)
  const displayItems = [...items].reverse();

  const { page, limit, skip } = clampPagination(params.page, params.limit);
  const total = displayItems.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const paginated = displayItems.slice(skip, skip + limit);

  return {
    data: paginated,
    meta: {
      total,
      page,
      limit,
      totalPages,
      totalMasuk: Math.round(totalMasuk),
      totalKeluar: Math.round(totalKeluar),
      netKas: Math.round(netKas),
      saldoAkhir: Math.round(saldoAkhir),
      totalMutasi: Math.round(totalMutasi),
      countMasuk,
      countKeluar,
      countMutasi,
    },
    options: {
      accounts: uniqueAccounts,
      years: [2026, 2025, 2024, 2023],
    },
  };
}

/** Ekspor daftar aset ke CSV (mencegah formula injection). */
export async function eksporAsetCsv(params: {
  year?: number;
  status?: string;
  q?: string;
}): Promise<{ filename: string; body: string }> {
  const where: Prisma.AsetWhereInput = {};

  if (params.year && Number.isInteger(params.year)) {
    where.tahunPembelian = {
      gte: new Date(Date.UTC(params.year, 0, 1)),
      lt: new Date(Date.UTC(params.year + 1, 0, 1)),
    };
  }

  if (params.q?.trim()) {
    where.namaAset = { contains: params.q.trim() };
  }

  const rows = await prisma.aset.findMany({
    where,
    orderBy: [{ namaAset: "asc" }, { kode: "asc" }],
  });

  const now = new Date();
  let enriched = rows.map((a) => toAsetRow(a, now));

  if (params.status && params.status !== "ALL") {
    enriched = enriched.filter((a) => a.status === params.status);
  }

  const csvRows: Sel[][] = [
    [
      "No",
      "Nama Aset",
      "Kode",
      "Spesifikasi",
      "Lokasi",
      "Harga Perolehan",
      "Tgl Beli",
      "Umur (Thn)",
      "Nilai Residu",
      "Bulan Terpakai",
      "Depresiasi / Bulan",
      "Akumulasi Depresiasi",
      "Nilai Buku Saat Ini",
      "Status",
      "Keterangan",
    ],
    ...enriched.map((a, idx): Sel[] => {
      let statusLabel = "Data Belum Lengkap";
      if (a.status === "AKTIF") statusLabel = "Aktif Disusutkan";
      else if (a.status === "HABIS_MANFAAT") statusLabel = "Habis Masa Manfaat";
      else if (a.status === "BELUM_MULAI") statusLabel = "Belum Dimulai";

      return [
        idx + 1,
        a.namaAset,
        a.kode || "-",
        a.spesifikasi || "-",
        a.lokasi || "-",
        a.hargaBeli,
        a.tahunPembelian || "-",
        a.umurEkonomisThn !== null ? a.umurEkonomisThn : "-",
        a.nilaiResidu !== null ? a.nilaiResidu : "-",
        a.isComplete ? a.bulanTerpakai : "-",
        a.isComplete ? a.depresiasiBulanan : "-",
        a.isComplete ? a.akumulasiDepresiasi : "-",
        a.nilaiBuku,
        statusLabel,
        a.keterangan || "",
      ];
    }),
  ];

  const todayStr = isoDate(now);
  const filename = `Inventaris_Aset_Sigma_Finance_${todayStr}.csv`;

  return {
    filename,
    body: toCsv(csvRows),
  };
}

/**
 * Posting penyusutan bulanan aset ke tabel PenyusutanAset dan JurnalNeraca.
 * Idempoten: pemanggilan ulang untuk bulan yang sama menggantikan data periode tersebut tanpa menggandakan.
 * Dilakukan dalam satu prisma.$transaction.
 * @param year tahun (2000-2100)
 * @param month bulan 0-11 (kompatibel frontend/legacy) atau 1-12 bila month > 11
 */
export async function postPenyusutanBulanan(
  year: number,
  month: number
): Promise<PostDepresiasiResult> {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new AsetError("Tahun tidak valid (harus antara 2000 dan 2100).", 400);
  }

  // Normalisasi month: jika 0-11 -> bulan = month + 1; jika 1-12 -> bulan = month
  let bulan: number;
  let clientMonth: number;
  if (month >= 0 && month <= 11) {
    bulan = month + 1;
    clientMonth = month;
  } else if (month >= 1 && month <= 12) {
    bulan = month;
    clientMonth = month - 1;
  } else {
    throw new AsetError("Bulan tidak valid (harus 0-11 atau 1-12).", 400);
  }

  const tanggalAkhirBulan = endOfMonth(year, bulan);

  const result = await prisma.$transaction(async (tx) => {
    // Ambil master akun neraca untuk Akumulasi Penyusutan dan Modal Pemilik
    const akunList = await tx.kategoriTujuan.findMany({
      where: {
        isActive: true,
        nama: { in: [AKUN.AKUMULASI, AKUN.MODAL] },
      },
      select: { id: true, nama: true, kategoriNeraca: true, saldoNormal: true },
    });
    const akunByNama = new Map<string, AkunRef>(akunList.map((a) => [a.nama, a]));

    if (!akunByNama.has(AKUN.AKUMULASI) || !akunByNama.has(AKUN.MODAL)) {
      throw new AsetError("Akun neraca Akumulasi Penyusutan atau Modal Pemilik tidak ditemukan.", 500);
    }

    // Ambil semua aset
    const allAssets = await tx.aset.findMany({
      select: {
        id: true,
        namaAset: true,
        hargaBeli: true,
        nilaiResidu: true,
        umurEkonomisThn: true,
        tahunPembelian: true,
      },
    });

    interface SusutDraft {
      asetId: string;
      namaAset: string;
      nominal: number;
    }

    const drafts: SusutDraft[] = [];

    for (const a of allAssets) {
      const susutInput: AsetUntukSusut = {
        hargaBeli: Number(a.hargaBeli),
        nilaiResidu: a.nilaiResidu !== null ? Number(a.nilaiResidu) : null,
        umurEkonomisThn: a.umurEkonomisThn,
        tahunPembelian: a.tahunPembelian,
      };

      if (!dataSusutLengkap(susutInput)) continue;

      const jadwal = jadwalPenyusutan(susutInput, year, bulan);
      const targetBaris = jadwal.find((b) => b.tahun === year && b.bulan === bulan);
      if (targetBaris && targetBaris.nominal > 0) {
        drafts.push({
          asetId: a.id,
          namaAset: a.namaAset,
          nominal: targetBaris.nominal,
        });
      }
    }

    // Idempotensi: hapus penyusutan & jurnal neraca penyusutan untuk (year, bulan) sebelumnya
    const existing = await tx.penyusutanAset.findMany({
      where: { tahun: year, bulan },
      select: { id: true },
    });

    if (existing.length > 0) {
      const existingIds = existing.map((e) => e.id);
      await tx.jurnalNeraca.deleteMany({
        where: { penyusutanId: { in: existingIds } },
      });
      await tx.penyusutanAset.deleteMany({
        where: { id: { in: existingIds } },
      });
    }

    let totalNominal = 0;
    const groups: JurnalGroup[] = [];

    for (const d of drafts) {
      const penyusutanId = randomUUID();
      await tx.penyusutanAset.create({
        data: {
          id: penyusutanId,
          asetId: d.asetId,
          tahun: year,
          bulan,
          nominal: d.nominal,
        },
      });

      const g = jurnalPenyusutan({
        id: penyusutanId,
        tanggal: tanggalAkhirBulan,
        nominal: d.nominal,
        nama: d.namaAset,
      });

      groups.push(g);
      totalNominal += d.nominal;
    }

    if (groups.length > 0) {
      await postJurnal(tx, groups, akunByNama);
    }

    return {
      success: true,
      year,
      month: clientMonth,
      jurnal: groups.length * 2,
      nominal: Math.round(totalNominal * 100) / 100,
      postedCount: drafts.length,
    };
  });

  return result;
}

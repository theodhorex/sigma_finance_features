import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { PostDepresiasiResult } from "@/lib/types/aset";
import { endOfMonth, toJakartaDate } from "./dates";
import { dataSusutLengkap, jadwalPenyusutan, type AsetUntukSusut } from "./depresiasi";
import { AKUN, jurnalPenyusutan, postJurnal, type JurnalGroup } from "./jurnal";
import type { AkunRef } from "./types";

export class AsetError extends Error {
  constructor(message: string, public statusCode: number = 400) {
    super(message);
    this.name = "AsetError";
  }
}

export interface PenyusutanDbClient {
  $transaction?: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) => Promise<T>;
  aset?: {
    findMany: (args: {
      select: {
        id: true;
        namaAset: true;
        hargaBeli: true;
        nilaiResidu: true;
        umurEkonomisThn: true;
        tahunPembelian: true;
      };
    }) => Promise<
      Array<{
        id: string;
        namaAset: string;
        hargaBeli: unknown;
        nilaiResidu: unknown;
        umurEkonomisThn: number | null;
        tahunPembelian: Date | null;
      }>
    >;
  };
}

export interface HasilPenyusutanOtomatis {
  success: boolean;
  bulanDiposting: number;
  postedCount: number;
  jurnal: number;
  nominal: number;
  hasilPerBulan: PostDepresiasiResult[];
}

/**
 * Posting penyusutan bulanan aset ke tabel PenyusutanAset dan JurnalNeraca.
 * Idempoten: pemanggilan ulang untuk bulan yang sama menggantikan data periode tersebut tanpa menggandakan.
 */
export async function postPenyusutanBulananDenganDb(
  year: number,
  month: number,
  db?: PenyusutanDbClient
): Promise<PostDepresiasiResult> {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new AsetError("Tahun tidak valid (harus antara 2000 dan 2100).", 400);
  }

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

  const client: PenyusutanDbClient = db ?? (await import("@/lib/prisma")).prisma;
  const tanggalAkhirBulan = endOfMonth(year, bulan);

  const runTx = async (tx: Prisma.TransactionClient) => {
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
  };

  if (typeof client.$transaction === "function") {
    return client.$transaction(runTx);
  }
  return runTx(client as unknown as Prisma.TransactionClient);
}

/**
 * Posting penyusutan bulanan secara idempoten untuk setiap bulan dari bulan pembelian
 * aset paling awal yang datanya lengkap sampai bulan berjalan (zona waktu Asia/Jakarta),
 * dibatasi agar tidak melebihi akhir umur ekonomis terakhir.
 */
export async function postPenyusutanSampaiBulanIni(
  dbOrHari?: PenyusutanDbClient | Date,
  hariArg: Date = new Date()
): Promise<HasilPenyusutanOtomatis> {
  const db = dbOrHari instanceof Date ? undefined : dbOrHari;
  const hari = dbOrHari instanceof Date ? dbOrHari : hariArg;
  const client: PenyusutanDbClient = db ?? (await import("@/lib/prisma")).prisma;

  const selectFields = {
    id: true,
    namaAset: true,
    hargaBeli: true,
    nilaiResidu: true,
    umurEkonomisThn: true,
    tahunPembelian: true,
  } as const;

  const allAssets =
    typeof client.aset?.findMany === "function"
      ? await client.aset.findMany({ select: selectFields })
      : typeof client.$transaction === "function"
        ? await client.$transaction(async (tx) => tx.aset.findMany({ select: selectFields }))
        : [];

  let mulaiMin = Number.POSITIVE_INFINITY;
  let akhirUmurMaks = Number.NEGATIVE_INFINITY;

  for (const a of allAssets) {
    const hargaBeli = Number(a.hargaBeli ?? 0);
    const nilaiResidu = a.nilaiResidu !== null && a.nilaiResidu !== undefined ? Number(a.nilaiResidu) : null;
    const umurEkonomisThn = a.umurEkonomisThn !== null && a.umurEkonomisThn !== undefined ? Number(a.umurEkonomisThn) : null;
    const tgl = a.tahunPembelian ? new Date(a.tahunPembelian) : null;

    const susutInput: AsetUntukSusut = {
      hargaBeli,
      nilaiResidu,
      umurEkonomisThn,
      tahunPembelian: tgl && !isNaN(tgl.getTime()) ? tgl : null,
    };

    if (!dataSusutLengkap(susutInput) || !susutInput.tahunPembelian) continue;

    const umurBulan = Math.round((susutInput.umurEkonomisThn as number) * 12);
    const basis = Math.max(0, susutInput.hargaBeli - (susutInput.nilaiResidu as number));
    if (basis <= 0 || umurBulan <= 0) continue;

    const mulai = susutInput.tahunPembelian.getUTCFullYear() * 12 + susutInput.tahunPembelian.getUTCMonth();
    const akhirUmur = mulai + umurBulan - 1;

    if (mulai < mulaiMin) mulaiMin = mulai;
    if (akhirUmur > akhirUmurMaks) akhirUmurMaks = akhirUmur;
  }

  if (!Number.isFinite(mulaiMin) || !Number.isFinite(akhirUmurMaks)) {
    return {
      success: true,
      bulanDiposting: 0,
      postedCount: 0,
      jurnal: 0,
      nominal: 0,
      hasilPerBulan: [],
    };
  }

  const jkt = toJakartaDate(hari);
  const idxBulanBerjalan = jkt.getUTCFullYear() * 12 + jkt.getUTCMonth();
  const idxAkhir = Math.min(idxBulanBerjalan, akhirUmurMaks);

  if (mulaiMin > idxAkhir) {
    return {
      success: true,
      bulanDiposting: 0,
      postedCount: 0,
      jurnal: 0,
      nominal: 0,
      hasilPerBulan: [],
    };
  }

  let bulanDiposting = 0;
  let postedCount = 0;
  let jurnal = 0;
  let nominal = 0;
  const hasilPerBulan: PostDepresiasiResult[] = [];

  for (let idx = mulaiMin; idx <= idxAkhir; idx++) {
    const year = Math.floor(idx / 12);
    const month0 = idx % 12; // 0-11
    const res = await postPenyusutanBulananDenganDb(year, month0, client);
    bulanDiposting++;
    postedCount += res.postedCount;
    jurnal += res.jurnal;
    nominal += res.nominal;
    hasilPerBulan.push(res);
  }

  return {
    success: true,
    bulanDiposting,
    postedCount,
    jurnal,
    nominal: Math.round(nominal * 100) / 100,
    hasilPerBulan,
  };
}

import "server-only";
import { randomUUID } from "node:crypto";
import { isoDate } from "./dates";
import { AKUN } from "./jurnal";

export const TAG_SALDO_AWAL_KAS = "[SALDO_AWAL:KAS]";

export class SaldoAwalError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400,
  ) {
    super(message);
    this.name = "SaldoAwalError";
  }
}

/**
 * Validasi string cutoff tanggal kalender dengan format "YYYY-MM-DD" yang valid secara kalender.
 * Menolak format tidak sesuai atau tanggal semu (misal 2026-02-31).
 */
export function isValidCutoff(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export interface SaldoKasAwalResult {
  nominal: number;
  cutoff: string | null;
}

export interface SaldoAwalDbClient {
  jurnalNeraca: {
    findFirst(args: unknown): Promise<{
      nominal: number | { toString(): string };
      posisi: "DEBIT" | "KREDIT";
      tanggal: Date;
      deskripsi?: string | null;
    } | null>;
  };
}

export interface SaldoAwalTxClient extends SaldoAwalDbClient {
  kategoriTujuan: {
    findUnique(args: { where: { nama?: string; id?: string } }): Promise<{
      id: string;
      nama: string;
    } | null>;
  };
  jurnalNeraca: {
    findFirst(args: unknown): Promise<{
      nominal: number | { toString(): string };
      posisi: "DEBIT" | "KREDIT";
      tanggal: Date;
      deskripsi?: string | null;
    } | null>;
    deleteMany(args?: { where?: unknown }): Promise<{ count: number }>;
    createMany(args: {
      data: Array<{
        id: string;
        grupId: string;
        tanggal: Date;
        kategoriTujuanId: string;
        nominal: number;
        posisi: "DEBIT" | "KREDIT";
        jenisEfek: "UTAMA" | "SEKUNDER";
        sumber: "SALDO_AWAL";
        deskripsi: string;
      }>;
    }): Promise<{ count: number }>;
  };
}

/**
 * Mengambil saldo kas awal yang saat ini tercatat di database.
 */
export async function getSaldoKasAwal(
  db: SaldoAwalDbClient,
): Promise<SaldoKasAwalResult> {
  const row = await db.jurnalNeraca.findFirst({
    where: {
      sumber: "SALDO_AWAL",
      deskripsi: { contains: TAG_SALDO_AWAL_KAS },
      jenisEfek: "UTAMA",
    },
    orderBy: { createdAt: "desc" },
  });

  if (!row) {
    return { nominal: 0, cutoff: null };
  }

  const rawNominal = Number(row.nominal);
  const nominal = rawNominal * (row.posisi === "DEBIT" ? 1 : -1);
  return {
    nominal: Math.max(0, nominal),
    cutoff: isoDate(row.tanggal),
  };
}

/**
 * Mengganti saldo kas awal:
 * Hapus jurnal sumber SALDO_AWAL bertanda deskripsi `[SALDO_AWAL:KAS]`.
 * Jika nominal > 0: buat baru satu grup seimbang (Debit Kas Berjalan UTAMA / Kredit Modal Pemilik SEKUNDER, tanggal = cutoff).
 * Jika nominal === 0: hapus saja.
 */
export async function terapkanSaldoKasAwal(
  tx: SaldoAwalTxClient,
  nominal: number,
  cutoff?: string | null,
): Promise<SaldoKasAwalResult> {
  if (!Number.isFinite(nominal) || nominal < 0) {
    throw new SaldoAwalError(
      "Nominal harus berupa angka terhingga dan >= 0.",
      400,
    );
  }

  // Jika nominal 0: hapus saja jurnal lama
  if (nominal === 0) {
    if (cutoff !== undefined && cutoff !== null && cutoff !== "" && !isValidCutoff(cutoff)) {
      throw new SaldoAwalError(
        "Format cutoff tidak valid. Gunakan YYYY-MM-DD yang valid.",
        400,
      );
    }

    await tx.jurnalNeraca.deleteMany({
      where: {
        sumber: "SALDO_AWAL",
        deskripsi: { contains: TAG_SALDO_AWAL_KAS },
      },
    });

    return { nominal: 0, cutoff: null };
  }

  // Nominal > 0: cutoff wajib dan harus valid
  if (!cutoff || !isValidCutoff(cutoff)) {
    throw new SaldoAwalError(
      "Format cutoff tidak valid. Gunakan YYYY-MM-DD yang valid.",
      400,
    );
  }

  // Hapus jurnal lama dengan tag [SALDO_AWAL:KAS]
  await tx.jurnalNeraca.deleteMany({
    where: {
      sumber: "SALDO_AWAL",
      deskripsi: { contains: TAG_SALDO_AWAL_KAS },
    },
  });

  // Cari ID akun Kas Berjalan dan Modal Pemilik
  const [katKas, katModal] = await Promise.all([
    tx.kategoriTujuan.findUnique({ where: { nama: AKUN.KAS } }),
    tx.kategoriTujuan.findUnique({ where: { nama: AKUN.MODAL } }),
  ]);

  if (!katKas) {
    throw new SaldoAwalError(
      `Kategori tujuan "${AKUN.KAS}" tidak ditemukan di database.`,
      500,
    );
  }
  if (!katModal) {
    throw new SaldoAwalError(
      `Kategori tujuan "${AKUN.MODAL}" tidak ditemukan di database.`,
      500,
    );
  }

  const [yearStr, monthStr, dayStr] = cutoff.split("-");
  const tanggal = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr)),
  );
  const roundedNominal = Math.round(nominal * 100) / 100;
  const grupId = randomUUID();

  await tx.jurnalNeraca.createMany({
    data: [
      {
        id: randomUUID(),
        grupId,
        tanggal,
        kategoriTujuanId: katKas.id,
        nominal: roundedNominal,
        posisi: "DEBIT",
        jenisEfek: "UTAMA",
        sumber: "SALDO_AWAL",
        deskripsi: `${TAG_SALDO_AWAL_KAS} Saldo kas awal`,
      },
      {
        id: randomUUID(),
        grupId,
        tanggal,
        kategoriTujuanId: katModal.id,
        nominal: roundedNominal,
        posisi: "KREDIT",
        jenisEfek: "SEKUNDER",
        sumber: "SALDO_AWAL",
        deskripsi: `${TAG_SALDO_AWAL_KAS} Penyeimbang saldo kas awal`,
      },
    ],
  });

  return {
    nominal: roundedNominal,
    cutoff,
  };
}

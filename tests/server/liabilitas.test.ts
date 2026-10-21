import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import {
  aggregateTotals,
  bayarLiabilitas,
  calculateRowAmounts,
  clampMonthYear,
  clampPagination,
  validateBayarLiabilitas,
} from "@/lib/server/liabilitas";
import { prisma } from "@/lib/prisma";

describe("Liabilitas - clampPagination", () => {
  it("uses defaults when params undefined or empty", () => {
    expect(clampPagination()).toEqual({ page: 1, limit: 25, skip: 0 });
    expect(clampPagination(undefined, undefined)).toEqual({ page: 1, limit: 25, skip: 0 });
  });

  it("clamps page to minimum 1", () => {
    expect(clampPagination(0, 10)).toEqual({ page: 1, limit: 10, skip: 0 });
    expect(clampPagination(-5, 10)).toEqual({ page: 1, limit: 10, skip: 0 });
    expect(clampPagination(NaN, 10)).toEqual({ page: 1, limit: 10, skip: 0 });
  });

  it("clamps limit between 1 and 100", () => {
    expect(clampPagination(1, 0)).toEqual({ page: 1, limit: 1, skip: 0 });
    expect(clampPagination(1, 150)).toEqual({ page: 1, limit: 100, skip: 0 });
    expect(clampPagination(1, -10)).toEqual({ page: 1, limit: 1, skip: 0 });
    expect(clampPagination(1, 50)).toEqual({ page: 1, limit: 50, skip: 0 });
  });

  it("calculates skip accurately", () => {
    expect(clampPagination(3, 20)).toEqual({ page: 3, limit: 20, skip: 40 });
    expect(clampPagination(2, 25)).toEqual({ page: 2, limit: 25, skip: 25 });
  });
});

describe("Liabilitas - clampMonthYear", () => {
  const refDate = new Date("2026-10-15T00:00:00.000Z");

  it("uses reference date for defaults", () => {
    expect(clampMonthYear(undefined, undefined, refDate)).toEqual({ month: 10, year: 2026 });
  });

  it("clamps month between 1 and 12", () => {
    expect(clampMonthYear(0, 2026, refDate)).toEqual({ month: 1, year: 2026 });
    expect(clampMonthYear(13, 2026, refDate)).toEqual({ month: 12, year: 2026 });
    expect(clampMonthYear(-2, 2026, refDate)).toEqual({ month: 1, year: 2026 });
    expect(clampMonthYear(5, 2026, refDate)).toEqual({ month: 5, year: 2026 });
  });

  it("clamps year between 2000 and 2100", () => {
    expect(clampMonthYear(10, 1990, refDate)).toEqual({ month: 10, year: 2000 });
    expect(clampMonthYear(10, 2200, refDate)).toEqual({ month: 10, year: 2100 });
    expect(clampMonthYear(10, 2025, refDate)).toEqual({ month: 10, year: 2025 });
  });
});

describe("Liabilitas - calculateRowAmounts", () => {
  it("calculates IDR rows accurately", () => {
    const res = calculateRowAmounts(
      { nominal: 10_000_000, terbayar: 4_000_000, mataUang: "IDR" },
      15500
    );
    expect(res).toEqual({
      nominal: 10_000_000,
      terbayar: 4_000_000,
      sisa: 6_000_000,
      nominalIdr: 10_000_000,
      terbayarIdr: 4_000_000,
      sisaIdr: 6_000_000,
    });
  });

  it("calculates USD rows accurately with exchange rate", () => {
    const res = calculateRowAmounts(
      { nominal: 1000, terbayar: 250, mataUang: "USD" },
      15500
    );
    expect(res).toEqual({
      nominal: 1000,
      terbayar: 250,
      sisa: 750,
      nominalIdr: 15_500_000,
      terbayarIdr: 3_875_000,
      sisaIdr: 11_625_000,
    });
  });

  it("handles string or decimal inputs safely", () => {
    const res = calculateRowAmounts(
      { nominal: "5000", terbayar: "2000", mataUang: "USD" },
      16000
    );
    expect(res.sisa).toBe(3000);
    expect(res.nominalIdr).toBe(80_000_000);
    expect(res.terbayarIdr).toBe(32_000_000);
    expect(res.sisaIdr).toBe(48_000_000);
  });
});

describe("Liabilitas - aggregateTotals", () => {
  it("aggregates groups into IDR totals", () => {
    const groups = [
      { mataUang: "IDR", _sum: { nominal: 10_000_000, terbayar: 4_000_000 } },
      { mataUang: "USD", _sum: { nominal: 1000, terbayar: 200 } },
    ];
    const totals = aggregateTotals(groups, 15500);
    expect(totals).toEqual({
      totalNominal: 25_500_000,
      totalTerbayar: 7_100_000,
      totalSisa: 18_400_000,
    });
  });

  it("handles null sum values safely", () => {
    const groups = [{ mataUang: "IDR", _sum: { nominal: null, terbayar: null } }];
    const totals = aggregateTotals(groups, 15500);
    expect(totals).toEqual({
      totalNominal: 0,
      totalTerbayar: 0,
      totalSisa: 0,
    });
  });
});

describe("Liabilitas - validateBayarLiabilitas", () => {
  it("rejects non-positive amount", () => {
    expect(() =>
      validateBayarLiabilitas({ nominal: 1000, terbayar: 200 }, 0)
    ).toThrow("Nominal pembayaran harus berupa angka positif");

    expect(() =>
      validateBayarLiabilitas({ nominal: 1000, terbayar: 200 }, -50)
    ).toThrow("Nominal pembayaran harus berupa angka positif");
  });

  it("rejects payment exceeding current sisa", () => {
    expect(() =>
      validateBayarLiabilitas({ nominal: 1000, terbayar: 800 }, 201)
    ).toThrow("melebihi sisa hutang saat ini");
  });

  it("validates partial payment correctly", () => {
    const res = validateBayarLiabilitas({ nominal: 1000, terbayar: 200 }, 300);
    expect(res).toEqual({
      currentSisa: 800,
      newTerbayar: 500,
      newSisa: 500,
      newStatus: "SEBAGIAN",
    });
  });

  it("validates full payment (LUNAS) correctly", () => {
    const res = validateBayarLiabilitas({ nominal: 1000, terbayar: 200 }, 800);
    expect(res).toEqual({
      currentSisa: 800,
      newTerbayar: 1000,
      newSisa: 0,
      newStatus: "LUNAS",
    });
  });
});

describe("Liabilitas - bayarLiabilitas race condition protection", () => {
  it("re-reads row inside transaction so second concurrent payment exceeding remaining balance is rejected", async () => {
    // Shared state simulating database row
    const dbRow = {
      id: "liab-123",
      nama: "Hutang Supplier",
      kategori: "Hutang Usaha",
      nominal: 1000,
      terbayar: 200, // sisa = 800
      mataUang: "IDR",
      catatan: null as string | null,
      status: "BELUM_LUNAS",
    };

    // Mock prisma.$transaction with simulated serializable / row lock execution
    (prisma as unknown as { $transaction: unknown }).$transaction = vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $queryRaw: vi.fn(async () => [
          {
            id: dbRow.id,
            nama: dbRow.nama,
            kategori: dbRow.kategori,
            nominal: dbRow.nominal,
            terbayar: dbRow.terbayar,
            mataUang: dbRow.mataUang,
            catatan: dbRow.catatan,
          },
        ]),
        liabilitas: {
          update: vi.fn(async ({ data }: { data: { terbayar: number; status: string; catatan: string } }) => {
            dbRow.terbayar = data.terbayar;
            dbRow.status = data.status;
            dbRow.catatan = data.catatan;
            return {
              id: dbRow.id,
              nama: dbRow.nama,
              terbayar: dbRow.terbayar,
              status: dbRow.status,
              catatan: dbRow.catatan,
            };
          }),
        },
        kategoriTujuan: {
          findFirst: vi.fn(async ({ where }: { where: { nama?: string; OR?: unknown } }) => {
            if (where?.nama === "Kas Berjalan") {
              return { id: "kt-kas", nama: "Kas Berjalan" };
            }
            return { id: "kt-hutang", nama: "Hutang Usaha" };
          }),
        },
        jurnalNeraca: {
          createMany: vi.fn(async () => ({ count: 2 })),
        },
      };
      return cb(tx);
    });

    // First payment: 500 (sisa is 800 -> new sisa is 300) -> succeeds
    const res1 = await bayarLiabilitas("liab-123", { bayarNominal: 500 });
    expect(res1.terbayar).toBe(700);
    expect(res1.sisa).toBe(300);

    // Second payment concurrent request: also requests 500
    // Because bayarLiabilitas re-reads inside transaction, it sees terbayar = 700 (sisa = 300)
    // 500 > 300, so it must throw LiabilitasError!
    await expect(bayarLiabilitas("liab-123", { bayarNominal: 500 })).rejects.toThrow(
      "melebihi sisa hutang saat ini"
    );

    // Verify DB row terbayar remains 700
    expect(dbRow.terbayar).toBe(700);
  });
});

describe("Liabilitas - bayarLiabilitas akun hutang", () => {
  const siapkan = (akunHutangAda: boolean) => {
    const dibuat: Array<{ kategoriTujuanId: string; posisi: string }> = [];
    const mencari: Array<{ nama?: string; kategoriNeraca?: string; OR?: unknown }> = [];
    (prisma as unknown as { $transaction: unknown }).$transaction = vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        $queryRaw: vi.fn(async () => [{ id: "l1", nama: "Hutang Pajak September", kategori: "Hutang Pajak", nominal: 1000, terbayar: 0, mataUang: "IDR", catatan: null }]),
        liabilitas: { update: vi.fn(async () => ({ id: "l1", nama: "x", terbayar: 400, status: "SEBAGIAN", catatan: "" })) },
        kategoriTujuan: {
          findFirst: vi.fn(async ({ where }: { where: { nama?: string; kategoriNeraca?: string; OR?: unknown } }) => {
            mencari.push(where);
            if (where.nama === "Kas Berjalan") return { id: "kt-kas", nama: "Kas Berjalan" };
            return akunHutangAda && where.nama === "Hutang Pajak" ? { id: "kt-pajak", nama: "Hutang Pajak" } : null;
          }),
        },
        jurnalNeraca: { createMany: vi.fn(async ({ data }: { data: typeof dibuat }) => { dibuat.push(...data); return { count: data.length }; }) },
      }),
    );
    return { dibuat, mencari };
  };

  it("mendebit akun hutang sesuai kategori, bukan akun hutang lain", async () => {
    const { dibuat, mencari } = siapkan(true);
    await bayarLiabilitas("l1", { bayarNominal: 400 });
    expect(mencari.some((w) => w.OR !== undefined)).toBe(false);
    expect(dibuat.find((d) => d.posisi === "DEBIT")?.kategoriTujuanId).toBe("kt-pajak");
  });

  it("membatalkan pembayaran bila akun neraca kategori tidak ada, tanpa jatuh ke akun lain", async () => {
    const { dibuat } = siapkan(false);
    await expect(bayarLiabilitas("l1", { bayarNominal: 400 })).rejects.toThrow("tidak ditemukan");
    expect(dibuat).toHaveLength(0);
  });
});

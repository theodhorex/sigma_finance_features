import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import {
  aggregateTotals,
  calculateRowAmounts,
  clampMonthYear,
  clampPagination,
} from "@/lib/server/pindah-akun";

describe("PindahAkun - clampPagination", () => {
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

describe("PindahAkun - clampMonthYear", () => {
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

describe("PindahAkun - calculateRowAmounts", () => {
  it("calculates IDR rows accurately", () => {
    const res = calculateRowAmounts(
      {
        nominal: 1_000_000,
        mataUangAsal: "IDR",
        nominalTujuan: 1_000_000,
        mataUangTujuan: "IDR",
      },
      15500
    );
    expect(res).toEqual({
      nominal: 1_000_000,
      nominalIdr: 1_000_000,
      nominalTujuan: 1_000_000,
      nominalTujuanIdr: 1_000_000,
    });
  });

  it("calculates USD to IDR transfer accurately", () => {
    const res = calculateRowAmounts(
      {
        nominal: 100,
        mataUangAsal: "USD",
        nominalTujuan: 1_550_000,
        mataUangTujuan: "IDR",
      },
      15500
    );
    expect(res).toEqual({
      nominal: 100,
      nominalIdr: 1_550_000,
      nominalTujuan: 1_550_000,
      nominalTujuanIdr: 1_550_000,
    });
  });

  it("handles null nominalTujuan safely", () => {
    const res = calculateRowAmounts(
      {
        nominal: "500000",
        mataUangAsal: "IDR",
        nominalTujuan: null,
        mataUangTujuan: "IDR",
      },
      15500
    );
    expect(res.nominal).toBe(500_000);
    expect(res.nominalIdr).toBe(500_000);
    expect(res.nominalTujuan).toBeNull();
    expect(res.nominalTujuanIdr).toBeNull();
  });
});

describe("PindahAkun - aggregateTotals", () => {
  it("aggregates groups into IDR totalNominal", () => {
    const groups = [
      { mataUangAsal: "IDR", _sum: { nominal: 3_000_000 } },
      { mataUangAsal: "USD", _sum: { nominal: 200 } },
    ];
    const totals = aggregateTotals(groups, 15500);
    expect(totals).toEqual({
      totalNominal: 6_100_000,
    });
  });

  it("handles null sum values safely", () => {
    const groups = [{ mataUangAsal: "IDR", _sum: { nominal: null } }];
    const totals = aggregateTotals(groups, 15500);
    expect(totals).toEqual({
      totalNominal: 0,
    });
  });
});

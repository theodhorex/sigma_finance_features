import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import {
  aggregateTotals,
  calculateRowAmounts,
  clampMonthYear,
  clampPagination,
} from "@/lib/server/pemasukan";

describe("clampPagination", () => {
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

describe("clampMonthYear", () => {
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

describe("calculateRowAmounts", () => {
  it("calculates IDR rows accurately", () => {
    const res = calculateRowAmounts({ total: 1_000_000, diterima: 750_000, mataUang: "IDR" }, 15500);
    expect(res).toEqual({
      total: 1_000_000,
      diterima: 750_000,
      sisa: 250_000,
      totalIdr: 1_000_000,
      diterimaIdr: 750_000,
      sisaIdr: 250_000,
    });
  });

  it("calculates USD rows accurately with exchange rate", () => {
    const res = calculateRowAmounts({ total: 100, diterima: 80, mataUang: "USD" }, 15500);
    expect(res).toEqual({
      total: 100,
      diterima: 80,
      sisa: 20,
      totalIdr: 1_550_000,
      diterimaIdr: 1_240_000,
      sisaIdr: 310_000,
    });
  });

  it("handles string or decimal inputs safely", () => {
    const res = calculateRowAmounts({ total: "500", diterima: "200", mataUang: "USD" }, 16000);
    expect(res.sisa).toBe(300);
    expect(res.totalIdr).toBe(8_000_000);
    expect(res.diterimaIdr).toBe(3_200_000);
    expect(res.sisaIdr).toBe(4_800_000);
  });
});

describe("aggregateTotals", () => {
  it("aggregates IDR and USD groups into IDR totals", () => {
    const groups = [
      { mataUang: "IDR", _sum: { total: 1_000_000, diterima: 600_000 } },
      { mataUang: "USD", _sum: { total: 100, diterima: 100 } },
    ];
    const totals = aggregateTotals(groups, 15500);
    expect(totals).toEqual({
      totalInvoiced: 2_550_000,
      totalDiterima: 2_150_000,
      totalSisa: 400_000,
    });
  });

  it("handles null sum values safely", () => {
    const groups = [
      { mataUang: "IDR", _sum: { total: null, diterima: null } },
    ];
    const totals = aggregateTotals(groups, 15500);
    expect(totals).toEqual({
      totalInvoiced: 0,
      totalDiterima: 0,
      totalSisa: 0,
    });
  });
});

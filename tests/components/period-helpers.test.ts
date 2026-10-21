import { describe, expect, it } from "vitest";
import {
  buildPeriodHref,
  describePeriod,
  normalizeMonth,
  normalizeYear,
} from "@/app/components/periodHelpers";

describe("normalizeMonth", () => {
  it("accepts a valid month string", () => {
    expect(normalizeMonth("3", 10)).toBe(3);
  });
  it("clamps out-of-range values into 1..12", () => {
    expect(normalizeMonth("0", 10)).toBe(10);
    expect(normalizeMonth("13", 10)).toBe(12);
    expect(normalizeMonth("-4", 10)).toBe(1);
  });
  it("falls back for missing or non-numeric input", () => {
    expect(normalizeMonth(undefined, 10)).toBe(10);
    expect(normalizeMonth("abc", 10)).toBe(10);
    expect(normalizeMonth("", 10)).toBe(10);
  });
  it("truncates fractions", () => {
    expect(normalizeMonth("2.9", 10)).toBe(2);
  });
});

describe("normalizeYear", () => {
  it("accepts a valid year", () => {
    expect(normalizeYear("2025", 2026)).toBe(2025);
  });
  it("falls back for missing, non-numeric, or implausible years", () => {
    expect(normalizeYear(undefined, 2026)).toBe(2026);
    expect(normalizeYear("abc", 2026)).toBe(2026);
    expect(normalizeYear("12", 2026)).toBe(2026);
    expect(normalizeYear("99999", 2026)).toBe(2026);
  });
});

describe("buildPeriodHref", () => {
  it("builds month and year only", () => {
    expect(buildPeriodHref("/", { month: 10, year: 2026 })).toBe("/?month=10&year=2026");
  });
  it("keeps extra params and skips empty ones", () => {
    expect(
      buildPeriodHref("/", { month: 1, year: 2025 }, { entity: "store", q: "" })
    ).toBe("/?month=1&year=2025&entity=store");
  });
  it("omits entity=all style defaults when caller passes undefined", () => {
    expect(buildPeriodHref("/", { month: 5, year: 2024 }, { entity: undefined })).toBe(
      "/?month=5&year=2024"
    );
  });
});

describe("describePeriod", () => {
  it("describes month and year", () => {
    expect(describePeriod(10, 2026)).toBe("Oktober 2026");
  });
  it("describes year only", () => {
    expect(describePeriod(undefined, 2026)).toBe("Tahun 2026");
  });
  it("treats month without year as all periods (backend ignores month then)", () => {
    expect(describePeriod(10, undefined)).toBe("Semua periode");
    expect(describePeriod(undefined, undefined)).toBe("Semua periode");
  });
});

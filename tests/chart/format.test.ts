import { describe, expect, it } from "vitest";
import { formatCompactJt } from "@/lib/format";
import { chartSummary, formatClock } from "@/lib/chart-format";

describe("formatCompactJt (sumbu Y)", () => {
  it("memformat jutaan satu desimal", () => {
    expect(formatCompactJt(15_000_000)).toBe("15.0jt");
    expect(formatCompactJt(0)).toBe("0.0jt");
    expect(formatCompactJt(2_500_000)).toBe("2.5jt");
  });
});

describe("formatClock", () => {
  it("HH:MM:SS dua digit", () => {
    expect(formatClock(new Date(2026, 9, 20, 9, 5, 7))).toBe("09:05:07");
  });
});

describe("chartSummary", () => {
  const totals = { income: 3_000_000, expense: 1_000_000, net: 2_000_000 };
  it("ringkasan bulanan memuat jenis grafik, periode, dan total", () => {
    const s = chartSummary({ mode: "monthly", kind: "bar", month: 10, year: 2026, totals });
    expect(s).toContain("batang");
    expect(s).toContain("Oktober 2026");
    expect(s).toContain("Rp 3.000.000");
    expect(s).toContain("Rp 1.000.000");
    expect(s).toContain("Rp 2.000.000");
  });
  it("ringkasan tahunan memakai tahun saja", () => {
    const s = chartSummary({ mode: "yearly", kind: "line", month: 3, year: 2025, totals });
    expect(s).toContain("garis");
    expect(s).toContain("tahun 2025");
    expect(s).not.toContain("Maret");
  });
});

import { describe, expect, it } from "vitest";
import { balanceStatus, buildExportHref } from "@/app/components/reportHelpers";

describe("buildExportHref", () => {
  it("builds the laba-rugi CSV URL with period and entity", () => {
    const href = buildExportHref("laba-rugi", { month: 10, year: 2026 }, "robotics");
    expect(href).toBe("/api/reports/export?type=laba-rugi&format=csv&month=10&year=2026&entity=robotics");
  });

  it("builds the neraca CSV URL for all entities", () => {
    const href = buildExportHref("neraca", { month: 1, year: 2025 }, "all");
    expect(href).toBe("/api/reports/export?type=neraca&format=csv&month=1&year=2025&entity=all");
  });
});

describe("balanceStatus", () => {
  it("is balanced when assets equal liabilities plus equity", () => {
    expect(balanceStatus(1000, 400, 600)).toEqual({ balanced: true, difference: 0 });
  });

  it("tolerates a difference of 1 rupiah", () => {
    expect(balanceStatus(1000, 400, 599).balanced).toBe(true);
    expect(balanceStatus(1000, 400, 601).balanced).toBe(true);
  });

  it("is unbalanced beyond 1 rupiah and reports the absolute difference", () => {
    expect(balanceStatus(1000, 400, 597)).toEqual({ balanced: false, difference: 3 });
    expect(balanceStatus(500, 400, 600)).toEqual({ balanced: false, difference: 500 });
  });

  it("is balanced when everything is zero", () => {
    expect(balanceStatus(0, 0, 0).balanced).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import {
  formatAmountWithCurrency,
  isOverdue,
} from "@/app/liabilitas/lib/format";

describe("Liabilitas Format Helpers", () => {
  it("formats USD currency correctly", () => {
    expect(formatAmountWithCurrency(1500, "USD")).toBe("USD 1,500");
    expect(formatAmountWithCurrency(1500.5, "USD")).toBe("USD 1,500.50");
  });

  it("formats IDR currency correctly", () => {
    expect(formatAmountWithCurrency(2500000, "IDR")).toBe("Rp 2.500.000");
  });

  it("detects overdue liability correctly", () => {
    // Past date and not lunas
    expect(isOverdue("2020-01-01", "BELUM_LUNAS")).toBe(true);
    expect(isOverdue("2020-01-01", "SEBAGIAN")).toBe(true);

    // Past date but lunas -> not overdue
    expect(isOverdue("2020-01-01", "LUNAS")).toBe(false);

    // Null or future date -> not overdue
    expect(isOverdue(null, "BELUM_LUNAS")).toBe(false);
    expect(isOverdue("2099-01-01", "BELUM_LUNAS")).toBe(false);
  });
});

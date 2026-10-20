import { describe, expect, it } from "vitest";
import { validatePaymentAmount } from "@/app/liabilitas/lib/validation";

describe("Liabilitas Form - validatePaymentAmount", () => {
  it("rejects non-numeric, empty, or negative inputs", () => {
    expect(validatePaymentAmount("", 1000).valid).toBe(false);
    expect(validatePaymentAmount("abc", 1000).valid).toBe(false);
    expect(validatePaymentAmount(0, 1000).valid).toBe(false);
    expect(validatePaymentAmount(-500, 1000).valid).toBe(false);
  });

  it("rejects amounts greater than current sisa", () => {
    const res = validatePaymentAmount(1500, 1000);
    expect(res.valid).toBe(false);
    expect(res.error).toContain("melebihi sisa");
  });

  it("accepts valid partial payment", () => {
    const res = validatePaymentAmount(500, 1000);
    expect(res.valid).toBe(true);
    expect(res.amount).toBe(500);
    expect(res.error).toBeUndefined();
  });

  it("accepts exact payment to pay off (100%)", () => {
    const res = validatePaymentAmount(1000, 1000);
    expect(res.valid).toBe(true);
    expect(res.amount).toBe(1000);
  });

  it("handles decimal inputs correctly", () => {
    const res = validatePaymentAmount("250.75", 500);
    expect(res.valid).toBe(true);
    expect(res.amount).toBe(250.75);
  });
});

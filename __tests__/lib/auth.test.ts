import { describe, it, expect } from "vitest";
import { checkPassword, createSessionToken, verifySessionToken } from "@/lib/auth";

describe("lib/auth", () => {
  it("memverifikasi password dengan benar", () => {
    // Default fallback password adalah sigma2026
    expect(checkPassword("sigma2026")).toBe(true);
    expect(checkPassword("  sigma2026  ")).toBe(true);
    expect(checkPassword("wrong-password")).toBe(false);
    expect(checkPassword("")).toBe(false);
  });

  it("membuat dan memverifikasi token sesi", () => {
    const token = createSessionToken();
    expect(typeof token).toBe("string");
    expect(token.length).toBeGreaterThan(10);
    expect(verifySessionToken(token)).toBe(true);
  });

  it("menolak token yang salah atau kosong", () => {
    expect(verifySessionToken(null)).toBe(false);
    expect(verifySessionToken(undefined)).toBe(false);
    expect(verifySessionToken("")).toBe(false);
    expect(verifySessionToken("invalid-tampered-token")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { formatRuleSecondaryMeta } from "@/app/rules-kategori/components/rule-helpers";

describe("formatRuleSecondaryMeta", () => {
  it("membuat metadata satu sisi dengan target value", () => {
    const meta = formatRuleSecondaryMeta(
      "ASET",
      "Kas Berjalan",
      "Pembelian Aset",
      null,
      null,
      100
    );
    expect(meta).toBe("ASET → Kas Berjalan (Pembelian Aset) · Prio: 100");
  });

  it("membuat metadata dua sisi saat kategori terdampak ada", () => {
    const meta = formatRuleSecondaryMeta(
      "ASET",
      "Kas Berjalan",
      null,
      "LIABILITAS",
      "Hutang Bank",
      50
    );
    expect(meta).toBe("ASET → Kas Berjalan · 2-sisi: LIABILITAS → Hutang Bank · Prio: 50");
  });
});

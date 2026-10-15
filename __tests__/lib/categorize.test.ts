import { describe, it, expect } from "vitest";
import { applyRules } from "@/lib/categorize";
import type { CategorizationRule } from "@prisma/client";

function createMockRule(
  keyword: string,
  targetValue: string,
  priority: number = 0
): CategorizationRule {
  return {
    id: "rule-" + Math.random().toString(36).substring(7),
    keyword,
    type: "PENGELUARAN",
    kategoriNeraca: "ASET",
    kategoriTujuan: "Kas Berjalan",
    logikaPerhitungan: "TIDAK_BERPENGARUH",
    kategoriNeracaTerdampak: null,
    kategoriTujuanTerdampak: null,
    targetValue,
    priority,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe("applyRules", () => {
  it("mengembalikan null jika daftar rules kosong", () => {
    expect(applyRules("Pembelian sparepart robot", [])).toBeNull();
  });

  it("mengembalikan null jika tidak ada keyword yang cocok", () => {
    const rules = [createMockRule("pln", "Utilitas")];
    expect(applyRules("Beli kopi di Indomaret", rules)).toBeNull();
  });

  it("mencocokkan keyword secara case-insensitive", () => {
    const rules = [createMockRule("GRAB", "Transportasi")];
    expect(applyRules("Tagihan grab ride meeting", rules)).toBe("Transportasi");
  });

  it("mengutamakan rule dengan prioritas tertinggi", () => {
    const rules = [
      createMockRule("tokopedia", "Operasional Umum", 1),
      createMockRule("tokopedia official store", "Pengadaan Komponen", 10),
    ];
    expect(applyRules("Pembelian di tokopedia official store", rules)).toBe(
      "Pengadaan Komponen"
    );
  });

  it("memilih keyword terpanjang jika prioritas sama", () => {
    const rules = [
      createMockRule("shopee", "Marketplace", 5),
      createMockRule("shopee paylater", "Cicilan & Hutang", 5),
    ];
    expect(applyRules("Tagihan shopee paylater cicilan ke-2", rules)).toBe(
      "Cicilan & Hutang"
    );
  });
});

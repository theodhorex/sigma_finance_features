import { describe, it, expect } from "vitest";
import {
  applyRules,
  matchRuleFull,
  applyRulesFull,
  createFallbackRule,
} from "@/lib/categorize";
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

describe("matchRuleFull", () => {
  it("mengembalikan null jika daftar rules kosong", () => {
    expect(matchRuleFull("Pinjaman modal bank", [])).toBeNull();
  });

  it("Kasus Fallback: mengembalikan null jika tidak ada keyword yang cocok", () => {
    // Penjelasan arsitektur: matchRuleFull sengaja mengembalikan null jika tidak ada rule yang cocok.
    // Hal ini memungkinkan pemanggil mengetahui secara definitif bahwa tidak ada rule kustom yang match,
    // sehingga pemanggil dapat menentukan apakah ingin memakai createFallbackRule() atau membiarkan kategori kosong.
    const rules = [createMockRule("tokopedia", "Operasional Umum")];
    expect(matchRuleFull("Bunga pinjaman BCA", rules)).toBeNull();
  });

  it("mengembalikan objek rule utuh 7 field saat cocok", () => {
    const ruleBank: CategorizationRule = {
      ...createMockRule("pinjaman bca", "Hutang Bank", 10),
      type: "PEMASUKAN",
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
      kategoriNeracaTerdampak: "LIABILITAS",
      kategoriTujuanTerdampak: "Hutang Bank",
    };

    const matched = matchRuleFull("Penerimaan pinjaman bca kantor", [ruleBank]);
    expect(matched).not.toBeNull();
    expect(matched?.keyword).toBe("pinjaman bca");
    expect(matched?.type).toBe("PEMASUKAN");
    expect(matched?.kategoriNeraca).toBe("ASET");
    expect(matched?.kategoriTujuan).toBe("Kas Berjalan");
    expect(matched?.logikaPerhitungan).toBe("MENAMBAH_KATEGORI_LAIN");
    expect(matched?.kategoriNeracaTerdampak).toBe("LIABILITAS");
    expect(matched?.kategoriTujuanTerdampak).toBe("Hutang Bank");
  });

  it("mencocokkan keyword secara case-insensitive", () => {
    const rules = [createMockRule("GRAB", "Transportasi")];
    const matched = matchRuleFull("Tagihan grab ride meeting", rules);
    expect(matched?.targetValue).toBe("Transportasi");
  });

  it("mengutamakan rule dengan prioritas tertinggi", () => {
    const rules = [
      createMockRule("tokopedia", "Operasional Umum", 1),
      createMockRule("tokopedia official store", "Pengadaan Komponen", 10),
    ];
    const matched = matchRuleFull("Pembelian di tokopedia official store", rules);
    expect(matched?.targetValue).toBe("Pengadaan Komponen");
    expect(matched?.priority).toBe(10);
  });

  it("memilih keyword terpanjang jika prioritas sama", () => {
    const rules = [
      createMockRule("shopee", "Marketplace", 5),
      createMockRule("shopee paylater", "Cicilan & Hutang", 5),
    ];
    const matched = matchRuleFull("Tagihan shopee paylater cicilan ke-2", rules);
    expect(matched?.targetValue).toBe("Cicilan & Hutang");
  });

  it("dapat memfilter berdasarkan uploadType jika ditentukan", () => {
    const rulePemasukan: CategorizationRule = {
      ...createMockRule("transfer", "Omset"),
      type: "PEMASUKAN",
    };
    const rulePengeluaran: CategorizationRule = {
      ...createMockRule("transfer", "Biaya Admin"),
      type: "PENGELUARAN",
    };

    const matched = matchRuleFull("transfer bulanan", [rulePemasukan, rulePengeluaran], "PEMASUKAN");
    expect(matched?.targetValue).toBe("Omset");
    expect(matched?.type).toBe("PEMASUKAN");
  });

  it("applyRulesFull adalah alias yang identik dengan matchRuleFull", () => {
    expect(applyRulesFull).toBe(matchRuleFull);
  });
});

describe("createFallbackRule", () => {
  it("menghasilkan objek fallback sesuai ketentuan Rencana Fase 1 Bagian 3.2", () => {
    const fallback = createFallbackRule("PEMASUKAN");
    expect(fallback.kategoriNeraca).toBe("ASET");
    expect(fallback.kategoriTujuan).toBe("Kas Berjalan");
    expect(fallback.logikaPerhitungan).toBe("TIDAK_BERPENGARUH");
    expect(fallback.kategoriNeracaTerdampak).toBeNull();
    expect(fallback.kategoriTujuanTerdampak).toBeNull();
    expect(fallback.targetValue).toBe("Lain-lain / Belum Terkategori");
    expect(fallback.type).toBe("PEMASUKAN");
  });
});


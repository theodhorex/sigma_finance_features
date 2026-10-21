import { describe, expect, it, vi } from "vitest";
import { ATURAN_BAWAAN_SEED, seedRulesBawaan } from "@/prisma/seed";

describe("seedRulesBawaan", () => {
  it("memiliki tepat 5 aturan bawaan sesuai spesifikasi task", () => {
    expect(ATURAN_BAWAAN_SEED).toHaveLength(5);

    // Pastikan tidak ada aturan untuk Modal Pemilik (belum diputuskan pemilik)
    for (const r of ATURAN_BAWAAN_SEED) {
      expect(r.akunTerdampak).not.toBe("Modal Pemilik");
      expect(r.priority).toBe(100);
      expect(r.logikaPerhitungan).toBe("MENAMBAH_KATEGORI_LAIN");
      expect(r.akunUtama).toBe("Kas Berjalan");
    }

    const pemasukanRules = ATURAN_BAWAAN_SEED.filter((r) => r.type === "PEMASUKAN");
    expect(pemasukanRules).toHaveLength(2);
    expect(pemasukanRules.map((r) => r.keyword)).toEqual([
      "Pinjaman Bank",
      "Pinjaman Modal Kerja",
    ]);
    expect(pemasukanRules.every((r) => r.akunTerdampak === "Hutang Bank")).toBe(true);
    expect(pemasukanRules.every((r) => r.targetValue === "Pinjaman Bank")).toBe(true);

    const pengeluaranRules = ATURAN_BAWAAN_SEED.filter((r) => r.type === "PENGELUARAN");
    expect(pengeluaranRules).toHaveLength(3);
    expect(pengeluaranRules.map((r) => r.keyword)).toEqual([
      "Pembelian Aset",
      "Beli Aset",
      "Pembelian Alat",
    ]);
    expect(pengeluaranRules.every((r) => r.akunTerdampak === "Aset Tetap")).toBe(true);
    expect(pengeluaranRules.every((r) => r.targetValue === "Pembelian Aset")).toBe(true);
  });

  interface StoredRule {
    keyword: string;
    type: string;
    priority: number;
    targetValue: string;
    kategoriTujuanId: string;
    kategoriTujuanTerdampakId: string;
    logikaPerhitungan: string;
    isActive: boolean;
  }

  it("berjalan idempoten: seed dua kali tidak menggandakan aturan dan tidak menimpa aturan yang ada", async () => {
    const rulesInDb: StoredRule[] = [];
    const mockDb = {
      categorizationRule: {
        findFirst: vi.fn().mockImplementation(async ({ where }) => {
          return rulesInDb.find(
            (r) => r.keyword === where.keyword && r.type === where.type,
          ) ?? null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: StoredRule }) => {
          rulesInDb.push(data);
          return data;
        }),
      },
      kategoriTujuan: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          return { id: `id-${where.nama}`, nama: where.nama };
        }),
      },
    };

    // Jalankan pertama kali
    const res1 = await seedRulesBawaan(mockDb);
    expect(res1.dibuat).toBe(5);
    expect(res1.dilewati).toBe(0);
    expect(rulesInDb).toHaveLength(5);

    // Ubah satu aturan seolah-olah diubah oleh user (misal ganti priority)
    rulesInDb[0].priority = 200;
    rulesInDb[0].targetValue = "Target Diubah User";

    // Jalankan kedua kali
    const res2 = await seedRulesBawaan(mockDb);
    expect(res2.dibuat).toBe(0);
    expect(res2.dilewati).toBe(5);
    expect(rulesInDb).toHaveLength(5);

    // Aturan yang diubah pengguna tetap terjaga (tidak ditimpa)
    expect(rulesInDb[0].priority).toBe(200);
    expect(rulesInDb[0].targetValue).toBe("Target Diubah User");
  });
});

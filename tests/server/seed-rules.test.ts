import { describe, expect, it, vi } from "vitest";
import { ATURAN_BAWAAN_SEED, ATURAN_LAMA_SEED, KATEGORI_SEED, seedRulesBawaan, seedRulesLama } from "@/prisma/seed";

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

describe("seedRulesLama (43 aturan proyek lama)", () => {
  interface Tersimpan {
    id: string;
    keyword: string;
    type: string;
    priority: number;
    targetValue: string;
    kategoriTujuanTerdampakId: string | null;
    logikaPerhitungan: string;
  }

  function buatDb(akunAda: (nama: string) => boolean = () => true) {
    const rules: Tersimpan[] = [];
    const db = {
      categorizationRule: {
        findFirst: vi.fn(async ({ where }: { where: { keyword: string; type: string } }) =>
          rules.find((r) => r.keyword === where.keyword && r.type === where.type) ?? null,
        ),
        create: vi.fn(async ({ data }: { data: Tersimpan }) => {
          rules.push(data);
          return data;
        }),
      },
      kategoriTujuan: {
        findUnique: vi.fn(async ({ where }: { where: { nama: string } }) => (akunAda(where.nama) ? { id: `id-${where.nama}` } : null)),
      },
    };
    return { db, rules };
  }

  it("data JSON valid: 43 aturan, tipe PEMASUKAN/PENGELUARAN, akun tujuan ada di KATEGORI_SEED, kunci unik", () => {
    expect(ATURAN_LAMA_SEED).toHaveLength(43);
    const akun = new Set(KATEGORI_SEED.map((k) => k.nama));
    for (const r of ATURAN_LAMA_SEED) {
      expect(["PEMASUKAN", "PENGELUARAN"]).toContain(r.type);
      expect(akun.has(r.kategoriTujuan)).toBe(true);
      expect(r.kategoriTujuanTerdampak).toBeNull();
      expect(r.logikaPerhitungan).toBe("TIDAK_BERPENGARUH");
      expect(r.priority).toBeGreaterThanOrEqual(4);
      expect(r.priority).toBeLessThanOrEqual(9);
    }
    const kunci = [...ATURAN_LAMA_SEED, ...ATURAN_BAWAAN_SEED].map((r) => `${r.type}:${r.keyword}`);
    expect(new Set(kunci).size).toBe(48);
  });

  it("seed dua kali menghasilkan 48 aturan, tidak menggandakan, dan tidak menimpa aturan yang diubah", async () => {
    const { db, rules } = buatDb();
    expect((await seedRulesBawaan(db)).dibuat).toBe(5);
    const res1 = await seedRulesLama(db);
    expect(res1).toEqual({ dibuat: 43, dilewati: 0, tanpaAkun: [] });
    expect(rules).toHaveLength(48);

    const lama = rules.find((r) => r.keyword === ATURAN_LAMA_SEED[0].keyword)!;
    lama.priority = 99;
    lama.targetValue = "Diubah Pengguna";

    await seedRulesBawaan(db);
    const res2 = await seedRulesLama(db);
    expect(res2).toEqual({ dibuat: 0, dilewati: 43, tanpaAkun: [] });
    expect(rules).toHaveLength(48);
    expect(lama.priority).toBe(99);
    expect(lama.targetValue).toBe("Diubah Pengguna");
  });

  it("aturan bawaan baru (100) selalu lebih tinggi dari aturan lama", async () => {
    const { db, rules } = buatDb();
    await seedRulesBawaan(db);
    await seedRulesLama(db);
    const prioLama = Math.max(...ATURAN_LAMA_SEED.map((r) => r.priority));
    expect(Math.min(...ATURAN_BAWAAN_SEED.map((r) => r.priority))).toBeGreaterThan(prioLama);
    expect(rules.filter((r) => r.priority === 100)).toHaveLength(5);
  });

  it("melewati aturan yang akunnya tidak ada dengan catatan, tanpa gagal", async () => {
    const { db, rules } = buatDb((nama) => nama !== "Kas Berjalan");
    const res = await seedRulesLama(db);
    expect(res.dibuat).toBe(0);
    expect(res.tanpaAkun).toHaveLength(43);
    expect(rules).toHaveLength(0);
  });
});

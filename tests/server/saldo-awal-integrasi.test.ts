import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/saldo-awal/kas/route";
import { AKUN } from "@/lib/server/jurnal";
import {
  TAG_SALDO_AWAL_KAS,
  terapkanSaldoKasAwal,
  getSaldoKasAwal,
} from "@/lib/server/saldo-awal";
import { seedRulesBawaan } from "@/prisma/seed";
import { hitungLabaRugi } from "@/lib/server/laporan";
import { prisma } from "@/lib/prisma";

interface JurnalEntry {
  id: string;
  grupId: string;
  tanggal: Date;
  kategoriTujuanId: string;
  nominal: number;
  posisi: "DEBIT" | "KREDIT";
  jenisEfek: "UTAMA" | "SEKUNDER";
  sumber: string;
  deskripsi: string;
  pemasukanId?: string;
  pengeluaranId?: string;
}

// Mock prisma memory store
let jurnalStore: JurnalEntry[] = [];

const mockKategoriKas = { id: "kt-kas", nama: AKUN.KAS, kategoriNeraca: "ASET", saldoNormal: "DEBIT" };
const mockKategoriModal = { id: "kt-modal", nama: AKUN.MODAL, kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" };
const mockKategoriAset = { id: "kt-aset", nama: AKUN.ASET_TETAP, kategoriNeraca: "ASET", saldoNormal: "DEBIT" };
const mockKategoriHutang = { id: "kt-hutang", nama: "Hutang Bank", kategoriNeraca: "LIABILITAS", saldoNormal: "KREDIT" };

const mockTx = {
  kategoriTujuan: {
    findUnique: vi.fn().mockImplementation(async ({ where }) => {
      if (where.nama === AKUN.KAS) return mockKategoriKas;
      if (where.nama === AKUN.MODAL) return mockKategoriModal;
      if (where.nama === AKUN.ASET_TETAP) return mockKategoriAset;
      if (where.nama === "Hutang Bank") return mockKategoriHutang;
      return null;
    }),
  },
  jurnalNeraca: {
    findFirst: vi.fn().mockImplementation(async () => {
      return jurnalStore.find(
        (j) =>
          j.sumber === "SALDO_AWAL" &&
          j.deskripsi?.includes(TAG_SALDO_AWAL_KAS) &&
          j.jenisEfek === "UTAMA",
      ) ?? null;
    }),
    deleteMany: vi.fn().mockImplementation(async () => {
      const initial = jurnalStore.length;
      jurnalStore = jurnalStore.filter(
        (j) => !(j.sumber === "SALDO_AWAL" && j.deskripsi?.includes(TAG_SALDO_AWAL_KAS)),
      );
      return { count: initial - jurnalStore.length };
    }),
    createMany: vi.fn().mockImplementation(async ({ data }: { data: JurnalEntry[] }) => {
      jurnalStore.push(...data);
      return { count: data.length };
    }),
  },
};

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn().mockImplementation(async (cb) => cb(mockTx)),
    $queryRaw: vi.fn(),
    jurnalNeraca: {
      findFirst: vi.fn().mockImplementation(async () => mockTx.jurnalNeraca.findFirst()),
    },
  },
}));

describe("Skenario Integrasi Saldo Kas Awal & Rules Bawaan (Step 15)", () => {
  beforeEach(() => {
    jurnalStore = [];
    vi.clearAllMocks();
  });

  it("(1) Penggantian idempoten: dua kali POST nilai berbeda -> hanya satu grup jurnal", async () => {
    // POST pertama: 50.000.000
    const req1 = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nominal: 50_000_000, cutoff: "2026-10-01" }),
    });
    const res1 = await POST(req1);
    expect(res1.status).toBe(200);
    const json1 = await res1.json();
    expect(json1).toEqual({ success: true, nominal: 50_000_000, cutoff: "2026-10-01" });

    // Cek store: tepat 2 baris (1 grup) senilai 50jt
    expect(jurnalStore).toHaveLength(2);
    const grupId1 = jurnalStore[0].grupId;
    expect(jurnalStore.every((j) => j.grupId === grupId1)).toBe(true);

    // POST kedua: 80.000.000 (menggantikan, bukan menambah jadi 130jt)
    const req2 = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nominal: 80_000_000, cutoff: "2026-10-01" }),
    });
    const res2 = await POST(req2);
    expect(res2.status).toBe(200);
    const json2 = await res2.json();
    expect(json2).toEqual({ success: true, nominal: 80_000_000, cutoff: "2026-10-01" });

    // Store tetap hanya 2 baris (1 grup), nominal 80jt (bukan 130jt)
    expect(jurnalStore).toHaveLength(2);
    const debitKas = jurnalStore.find((j) => j.posisi === "DEBIT");
    const kreditModal = jurnalStore.find((j) => j.posisi === "KREDIT");
    expect(debitKas?.nominal).toBe(80_000_000);
    expect(kreditModal?.nominal).toBe(80_000_000);
  });

  it("(2) Nominal 0 menghapus saldo awal", async () => {
    // Pasang saldo awal 50jt
    await terapkanSaldoKasAwal(mockTx as never, 50_000_000, "2026-10-01");
    expect(jurnalStore).toHaveLength(2);

    // POST nominal 0
    const req = new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nominal: 0 }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ success: true, nominal: 0, cutoff: null });

    // Jurnal terhapus bersih
    expect(jurnalStore).toHaveLength(0);

    // GET mengembalikan 0 dan null
    const getRes = await getSaldoKasAwal(mockTx as never);
    expect(getRes).toEqual({ nominal: 0, cutoff: null });
  });

  it("(3) Validasi cutoff dan nominal", async () => {
    // Nominal negatif
    const resNeg = await POST(
      new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nominal: -50_000, cutoff: "2026-10-01" }),
      }),
    );
    expect(resNeg.status).toBe(400);

    // Tanggal tidak valid: 2026-02-31
    const resTgl = await POST(
      new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nominal: 50_000_000, cutoff: "2026-02-31" }),
      }),
    );
    expect(resTgl.status).toBe(400);

    // Format tanggal bukan YYYY-MM-DD
    const resFormat = await POST(
      new NextRequest("http://localhost:3000/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nominal: 50_000_000, cutoff: "01/10/2026" }),
      }),
    );
    expect(resFormat.status).toBe(400);
  });

  it("(4) Jurnal seimbang: Dr Kas Berjalan == Cr Modal Pemilik", async () => {
    await terapkanSaldoKasAwal(mockTx as never, 75_250_000, "2026-10-01");
    expect(jurnalStore).toHaveLength(2);

    const debit = jurnalStore
      .filter((j) => j.posisi === "DEBIT")
      .reduce((sum, j) => sum + j.nominal, 0);
    const kredit = jurnalStore
      .filter((j) => j.posisi === "KREDIT")
      .reduce((sum, j) => sum + j.nominal, 0);

    expect(debit).toBe(75_250_000);
    expect(kredit).toBe(75_250_000);
    expect(debit - kredit).toBe(0);
  });

  it("(5) Laba Rugi tidak berubah akibat adanya saldo kas awal", async () => {
    // Jurnal saldo kas awal tidak memiliki pemasukanId / pengeluaranId
    await terapkanSaldoKasAwal(mockTx as never, 50_000_000, "2026-10-01");
    for (const j of jurnalStore) {
      expect(j.sumber).toBe("SALDO_AWAL");
      expect(j.pemasukanId).toBeUndefined();
      expect(j.pengeluaranId).toBeUndefined();
    }

    // hitungLabaRugi melakukan query ke tabel Pemasukan dan Pengeluaran
    vi.mocked(prisma.$queryRaw).mockImplementation(((async (sql: unknown) => {
      const sqlObj = sql as { strings?: string[] };
      const sqlText = String(sqlObj.strings ?? sql);
      if (sqlText.includes("Pemasukan")) {
        return [{ label: "Penjualan", mataUang: "IDR", c: 1, s: 10_000_000 }];
      }
      if (sqlText.includes("Pengeluaran")) {
        return [{ label: "Operasional", mataUang: "IDR", c: 1, s: 4_000_000 }];
      }
      return [];
    }) as unknown) as never);

    const lr = await hitungLabaRugi(2026, 10, "all");
    expect(lr.totalRevenue).toBe(10_000_000);
    expect(lr.totalExpense).toBe(4_000_000);
    expect(lr.net).toBe(6_000_000);
  });

  interface StoredRule {
    keyword: string;
    type: string;
    targetValue: string;
    kategoriTujuanId: string;
    logikaPerhitungan: string;
    kategoriTujuanTerdampakId: string;
    priority: number;
    isActive: boolean;
  }

  it("(6) Seed dua kali menghasilkan tepat 5 aturan bawaan tanpa duplikasi", async () => {
    const dbRules: StoredRule[] = [];
    const testDb = {
      categorizationRule: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { keyword: string; type: string } }) => {
          return dbRules.find((r) => r.keyword === where.keyword && r.type === where.type) ?? null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: StoredRule }) => {
          dbRules.push(data);
          return data;
        }),
      },
      kategoriTujuan: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { nama: string } }) => ({ id: `id-${where.nama}` })),
      },
    };

    // Seed 1
    const run1 = await seedRulesBawaan(testDb);
    expect(run1.dibuat).toBe(5);
    expect(dbRules).toHaveLength(5);

    // Seed 2
    const run2 = await seedRulesBawaan(testDb);
    expect(run2.dibuat).toBe(0);
    expect(run2.dilewati).toBe(5);
    expect(dbRules).toHaveLength(5);
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import {
  clampPagination,
  kalkulasiAset,
  postPenyusutanBulanan,
  validateAndDetectChanges,
} from "@/lib/server/aset";
import { prisma } from "@/lib/prisma";

describe("Aset - clampPagination", () => {
  it("uses defaults when params undefined or invalid", () => {
    expect(clampPagination()).toEqual({ page: 1, limit: 25, skip: 0 });
    expect(clampPagination(undefined, undefined)).toEqual({ page: 1, limit: 25, skip: 0 });
    expect(clampPagination(0, 0)).toEqual({ page: 1, limit: 1, skip: 0 });
    expect(clampPagination(-1, 200)).toEqual({ page: 1, limit: 100, skip: 0 });
  });

  it("calculates page and skip accurately", () => {
    expect(clampPagination(3, 20)).toEqual({ page: 3, limit: 20, skip: 40 });
    expect(clampPagination(5, 10)).toEqual({ page: 5, limit: 10, skip: 40 });
  });
});

describe("Aset - kalkulasiAset (nilai buku & penyusutan)", () => {
  const refDate = new Date("2026-10-15T00:00:00.000Z");

  it("marks as BELUM_LENGKAP when required depreciation attributes are missing", () => {
    const res1 = kalkulasiAset({ hargaBeli: 10_000_000, nilaiResidu: null, umurEkonomisThn: 5, tahunPembelian: "2024-01-01" }, refDate);
    expect(res1.status).toBe("BELUM_LENGKAP");
    expect(res1.nilaiBuku).toBe(10_000_000);
    expect(res1.akumulasiDepresiasi).toBe(0);
    expect(res1.isComplete).toBe(false);

    const res2 = kalkulasiAset({ hargaBeli: 5_000_000, nilaiResidu: 500_000, umurEkonomisThn: null, tahunPembelian: "2024-01-01" }, refDate);
    expect(res2.status).toBe("BELUM_LENGKAP");

    const res3 = kalkulasiAset({ hargaBeli: 5_000_000, nilaiResidu: 500_000, umurEkonomisThn: 0, tahunPembelian: "2024-01-01" }, refDate);
    expect(res3.status).toBe("BELUM_LENGKAP");

    const res4 = kalkulasiAset({ hargaBeli: 5_000_000, nilaiResidu: 500_000, umurEkonomisThn: 5, tahunPembelian: null }, refDate);
    expect(res4.status).toBe("BELUM_LENGKAP");
  });

  it("marks as BELUM_MULAI when purchase date is after target date", () => {
    const res = kalkulasiAset(
      {
        hargaBeli: 12_000_000,
        nilaiResidu: 1_200_000,
        umurEkonomisThn: 4,
        tahunPembelian: new Date("2027-01-01T00:00:00.000Z"),
      },
      refDate
    );
    expect(res.status).toBe("BELUM_MULAI");
    expect(res.nilaiBuku).toBe(12_000_000);
    expect(res.akumulasiDepresiasi).toBe(0);
    expect(res.bulanTerpakai).toBe(0);
  });

  it("calculates active straight-line depreciation accurately", () => {
    // Harga Beli: 10.500.000, Residu: 1.050.000, Umur: 5 thn (60 bln)
    // Basis: 9.450.000. Depresiasi/bln: 157.500. Depresiasi/thn: 1.890.000
    // Pembelian: 2024-01-01. Target: 2026-10-15.
    // Bulan terpakai: (2026 - 2024)*12 + (9 - 0) + 1 = 34 bulan.
    // Akumulasi: 34 * 157.500 = 5.355.000.
    // Nilai buku: 10.500.000 - 5.355.000 = 5.145.000.
    const res = kalkulasiAset(
      {
        hargaBeli: 10_500_000,
        nilaiResidu: 1_050_000,
        umurEkonomisThn: 5,
        tahunPembelian: new Date("2024-01-01T00:00:00.000Z"),
      },
      refDate
    );

    expect(res.status).toBe("AKTIF");
    expect(res.isComplete).toBe(true);
    expect(res.depresiasiTahunan).toBe(1_890_000);
    expect(res.depresiasiBulanan).toBe(157_500);
    expect(res.bulanTerpakai).toBe(34);
    expect(res.akumulasiDepresiasi).toBe(5_355_000);
    expect(res.nilaiBuku).toBe(5_145_000);
    expect(res.persenPenyusutan).toBe(57);
  });

  it("caps depreciation at salvage value when asset reaches economic life", () => {
    // Pembelian: 2020-01-01, Umur: 4 thn (48 bulan) -> habis Jan 2024
    // Target: 2026-10 (bulan terpakai 82 > 48)
    const res = kalkulasiAset(
      {
        hargaBeli: 20_000_000,
        nilaiResidu: 2_000_000,
        umurEkonomisThn: 4,
        tahunPembelian: new Date("2020-01-01T00:00:00.000Z"),
      },
      refDate
    );

    expect(res.status).toBe("HABIS_MANFAAT");
    expect(res.isComplete).toBe(true);
    expect(res.akumulasiDepresiasi).toBe(18_000_000);
    expect(res.nilaiBuku).toBe(2_000_000); // Tepat nilai residu
    expect(res.persenPenyusutan).toBe(100);
  });
});

describe("Aset - validateAndDetectChanges (validasi ketat edit)", () => {
  const current = {
    namaAset: "Laptop Dell XPS",
    kode: "AST-001",
    noSeri: "SN123456",
    spesifikasi: "Core i7 16GB",
    lokasi: "Kantor Pusat",
    supplier: "PT Jaya",
    hargaBeli: 15_000_000,
    tahunPembelian: new Date("2023-05-10T00:00:00.000Z"),
    umurEkonomisThn: 4,
    nilaiResidu: 1_500_000,
    keterangan: "Aset IT",
    imageUrl: null,
  };

  it("rejects empty namaAset", () => {
    expect(() => validateAndDetectChanges(current, { namaAset: "" })).toThrow(
      "Nama aset wajib diisi"
    );
    expect(() => validateAndDetectChanges(current, { namaAset: "   " })).toThrow(
      "Nama aset wajib diisi"
    );
  });

  it("rejects negative or invalid hargaBeli", () => {
    expect(() => validateAndDetectChanges(current, { hargaBeli: -500 })).toThrow(
      "Harga beli harus berupa angka valid >= 0"
    );
    expect(() => validateAndDetectChanges(current, { hargaBeli: NaN })).toThrow(
      "Harga beli harus berupa angka valid >= 0"
    );
  });

  it("rejects invalid nilaiResidu or residu exceeding hargaBeli", () => {
    expect(() => validateAndDetectChanges(current, { nilaiResidu: -100 })).toThrow(
      "Nilai residu harus berupa angka valid >= 0"
    );
    expect(() => validateAndDetectChanges(current, { nilaiResidu: 16_000_000 })).toThrow(
      "Nilai residu tidak boleh melebihi harga beli"
    );
  });

  it("rejects non-positive or non-integer umurEkonomisThn", () => {
    expect(() => validateAndDetectChanges(current, { umurEkonomisThn: 0 })).toThrow(
      "Umur ekonomis harus berupa bilangan bulat positif > 0"
    );
    expect(() => validateAndDetectChanges(current, { umurEkonomisThn: -3 })).toThrow(
      "Umur ekonomis harus berupa bilangan bulat positif > 0"
    );
    expect(() => validateAndDetectChanges(current, { umurEkonomisThn: 2.5 })).toThrow(
      "Umur ekonomis harus berupa bilangan bulat positif > 0"
    );
  });

  it("rejects invalid date string", () => {
    expect(() => validateAndDetectChanges(current, { tahunPembelian: "tanggal-palsu" })).toThrow(
      "Tanggal pembelian tidak valid"
    );
  });

  it("detects field changes correctly", () => {
    const { changes, hasChanges, data } = validateAndDetectChanges(current, {
      namaAset: "Laptop Dell XPS 15",
      lokasi: "Studio Kreatif",
      nilaiResidu: 2_000_000,
    });

    expect(hasChanges).toBe(true);
    expect(changes).toEqual({
      namaAset: { from: "Laptop Dell XPS", to: "Laptop Dell XPS 15" },
      lokasi: { from: "Kantor Pusat", to: "Studio Kreatif" },
      nilaiResidu: { from: 1_500_000, to: 2_000_000 },
    });
    expect(data.namaAset).toBe("Laptop Dell XPS 15");
    expect(data.lokasi).toBe("Studio Kreatif");
    expect(data.nilaiResidu).toBe(2_000_000);
  });

  it("returns hasChanges false when values are identical", () => {
    const { changes, hasChanges } = validateAndDetectChanges(current, {
      namaAset: "Laptop Dell XPS",
      kode: "AST-001",
    });

    expect(hasChanges).toBe(false);
    expect(Object.keys(changes)).toHaveLength(0);
  });
});

describe("Aset - postPenyusutanBulanan (idempotensi penyusutan)", () => {
  it("rejects invalid year or month", async () => {
    await expect(postPenyusutanBulanan(1990, 5)).rejects.toThrow("Tahun tidak valid");
    await expect(postPenyusutanBulanan(2026, 15)).rejects.toThrow("Bulan tidak valid");
  });

  it("posts monthly depreciation idempotently without duplicating journals on retry", async () => {
    // In-memory tables simulating database state
    let penyusutanDb: Array<{ id: string; asetId: string; tahun: number; bulan: number; nominal: number }> = [];
    let jurnalDb: Array<{ id: string; penyusutanId: string | null; nominal: number; posisi: string }> = [];

    const mockAset = [
      {
        id: "aset-1",
        namaAset: "Mesin Cetak 3D",
        hargaBeli: 12_000_000,
        nilaiResidu: 1_200_000,
        umurEkonomisThn: 3, // 36 bulan -> 300.000 / bln
        tahunPembelian: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        id: "aset-2",
        namaAset: "Meja Kerja Kayu",
        hargaBeli: 2_400_000,
        nilaiResidu: 0,
        umurEkonomisThn: 2, // 24 bulan -> 100.000 / bln
        tahunPembelian: new Date("2026-01-01T00:00:00.000Z"),
      },
    ];

    (prisma as unknown as { $transaction: unknown }).$transaction = vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        kategoriTujuan: {
          findMany: vi.fn(async () => [
            { id: "kt-susut", nama: "Akumulasi Penyusutan Aset Tetap", kategoriNeraca: "ASET", saldoNormal: "KREDIT" },
            { id: "kt-modal", nama: "Modal Pemilik", kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT" },
          ]),
        },
        aset: {
          findMany: vi.fn(async () => mockAset),
        },
        penyusutanAset: {
          findMany: vi.fn(async ({ where }: { where: { tahun: number; bulan: number } }) =>
            penyusutanDb.filter((p) => p.tahun === where.tahun && p.bulan === where.bulan)
          ),
          deleteMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) => {
            const count = penyusutanDb.filter((p) => where.id.in.includes(p.id)).length;
            penyusutanDb = penyusutanDb.filter((p) => !where.id.in.includes(p.id));
            return { count };
          }),
          create: vi.fn(async ({ data }: { data: { id: string; asetId: string; tahun: number; bulan: number; nominal: number } }) => {
            penyusutanDb.push(data);
            return data;
          }),
        },
        jurnalNeraca: {
          deleteMany: vi.fn(async ({ where }: { where: { penyusutanId: { in: string[] } } }) => {
            const count = jurnalDb.filter((j) => j.penyusutanId && where.penyusutanId.in.includes(j.penyusutanId)).length;
            jurnalDb = jurnalDb.filter((j) => !j.penyusutanId || !where.penyusutanId.in.includes(j.penyusutanId));
            return { count };
          }),
          createMany: vi.fn(async ({ data }: { data: Array<{ id: string; penyusutanId: string | null; nominal: number; posisi: string }> }) => {
            jurnalDb.push(...data);
            return { count: data.length };
          }),
        },
      };

      return cb(tx);
    });

    // Run 1: Post for 2026 month 9 (October, bulan 10)
    const run1 = await postPenyusutanBulanan(2026, 9);
    expect(run1.postedCount).toBe(2);
    expect(run1.nominal).toBe(400_000); // 300.000 + 100.000
    expect(run1.jurnal).toBe(4); // 2 aset * 2 jurnal seimbang (Dr/Cr)
    expect(penyusutanDb).toHaveLength(2);
    expect(jurnalDb).toHaveLength(4);

    // Run 2: Re-run immediately for the exact same year & month (simulating double POST / retry)
    const run2 = await postPenyusutanBulanan(2026, 9);
    expect(run2.postedCount).toBe(2);
    expect(run2.nominal).toBe(400_000);
    expect(run2.jurnal).toBe(4);

    // Idempotency check: database rows MUST NOT be duplicated!
    expect(penyusutanDb).toHaveLength(2);
    expect(jurnalDb).toHaveLength(4);
  });
});

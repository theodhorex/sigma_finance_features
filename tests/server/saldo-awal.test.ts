import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  TAG_SALDO_AWAL_KAS,
  isValidCutoff,
  getSaldoKasAwal,
  terapkanSaldoKasAwal,
  SaldoAwalError,
} from "@/lib/server/saldo-awal";
import { AKUN } from "@/lib/server/jurnal";

describe("isValidCutoff", () => {
  it("menerima format YYYY-MM-DD yang valid", () => {
    expect(isValidCutoff("2026-10-01")).toBe(true);
    expect(isValidCutoff("2024-02-29")).toBe(true); // kabisat
    expect(isValidCutoff("2026-12-31")).toBe(true);
  });

  it("menolak tanggal tidak valid kalender", () => {
    expect(isValidCutoff("2026-02-31")).toBe(false);
    expect(isValidCutoff("2025-02-29")).toBe(false); // bukan kabisat
    expect(isValidCutoff("2026-04-31")).toBe(false); // april hanya 30 hari
    expect(isValidCutoff("2026-13-01")).toBe(false);
  });

  it("menolak format bukan YYYY-MM-DD", () => {
    expect(isValidCutoff("")).toBe(false);
    expect(isValidCutoff(null)).toBe(false);
    expect(isValidCutoff(undefined)).toBe(false);
    expect(isValidCutoff("01-10-2026")).toBe(false);
    expect(isValidCutoff("2026/10/01")).toBe(false);
    expect(isValidCutoff("2026-1-1")).toBe(false);
    expect(isValidCutoff("abc")).toBe(false);
  });
});

describe("getSaldoKasAwal", () => {
  it("mengembalikan nominal 0 dan cutoff null jika belum ada", async () => {
    const mockDb = {
      jurnalNeraca: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };
    const res = await getSaldoKasAwal(mockDb as never);
    expect(res).toEqual({ nominal: 0, cutoff: null });
    expect(mockDb.jurnalNeraca.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          sumber: "SALDO_AWAL",
          jenisEfek: "UTAMA",
        }),
      }),
    );
  });

  it("mengembalikan nominal dan cutoff jika saldo awal ada", async () => {
    const mockDb = {
      jurnalNeraca: {
        findFirst: vi.fn().mockResolvedValue({
          nominal: 50_000_000,
          posisi: "DEBIT",
          tanggal: new Date("2026-10-01T00:00:00.000Z"),
          deskripsi: `${TAG_SALDO_AWAL_KAS} Saldo kas awal`,
        }),
      },
    };
    const res = await getSaldoKasAwal(mockDb as never);
    expect(res).toEqual({ nominal: 50_000_000, cutoff: "2026-10-01" });
  });
});

describe("terapkanSaldoKasAwal", () => {
  const katKas = { id: "kas-id", nama: AKUN.KAS };
  const katModal = { id: "modal-id", nama: AKUN.MODAL };

  interface MockCreatedRow {
    id: string;
    grupId: string;
    tanggal: Date;
    kategoriTujuanId: string;
    nominal: number;
    posisi: "DEBIT" | "KREDIT";
    jenisEfek: "UTAMA" | "SEKUNDER";
    sumber: string;
    deskripsi: string;
  }

  const createMockTx = () => {
    const createdData: MockCreatedRow[] = [];
    return {
      createdData,
      kategoriTujuan: {
        findUnique: vi.fn().mockImplementation(async ({ where }) => {
          if (where.nama === AKUN.KAS) return katKas;
          if (where.nama === AKUN.MODAL) return katModal;
          return null;
        }),
      },
      jurnalNeraca: {
        deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
        createMany: vi.fn().mockImplementation(async ({ data }: { data: MockCreatedRow[] }) => {
          createdData.push(...data);
          return { count: data.length };
        }),
      },
    };
  };

  it("membuat jurnal seimbang Dr Kas Berjalan / Cr Modal Pemilik saat nominal > 0", async () => {
    const tx = createMockTx();
    const res = await terapkanSaldoKasAwal(tx as never, 50_000_000, "2026-10-01");

    expect(res).toEqual({ nominal: 50_000_000, cutoff: "2026-10-01" });
    expect(tx.jurnalNeraca.deleteMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        sumber: "SALDO_AWAL",
      }),
    });
    expect(tx.createdData).toHaveLength(2);

    const debitRow = tx.createdData.find((r) => r.posisi === "DEBIT");
    const kreditRow = tx.createdData.find((r) => r.posisi === "KREDIT");

    expect(debitRow).toBeDefined();
    expect(kreditRow).toBeDefined();

    expect(debitRow!.kategoriTujuanId).toBe("kas-id");
    expect(debitRow!.jenisEfek).toBe("UTAMA");
    expect(debitRow!.nominal).toBe(50_000_000);
    expect(debitRow!.sumber).toBe("SALDO_AWAL");
    expect(debitRow!.deskripsi).toContain(TAG_SALDO_AWAL_KAS);

    expect(kreditRow!.kategoriTujuanId).toBe("modal-id");
    expect(kreditRow!.jenisEfek).toBe("SEKUNDER");
    expect(kreditRow!.nominal).toBe(50_000_000);
    expect(kreditRow!.sumber).toBe("SALDO_AWAL");
    expect(kreditRow!.deskripsi).toContain(TAG_SALDO_AWAL_KAS);

    // Keseimbangan jurnal: Dr = Cr
    expect(debitRow!.nominal).toBe(kreditRow!.nominal);
    expect(debitRow!.grupId).toBe(kreditRow!.grupId);
  });

  it("nominal 0 hanya menghapus jurnal lama tanpa membuat baru", async () => {
    const tx = createMockTx();
    const res = await terapkanSaldoKasAwal(tx as never, 0, "2026-10-01");

    expect(res).toEqual({ nominal: 0, cutoff: null });
    expect(tx.jurnalNeraca.deleteMany).toHaveBeenCalled();
    expect(tx.jurnalNeraca.createMany).not.toHaveBeenCalled();
    expect(tx.createdData).toHaveLength(0);
  });

  it("menolak nominal negatif atau bukan angka", async () => {
    const tx = createMockTx();
    await expect(terapkanSaldoKasAwal(tx as never, -100, "2026-10-01")).rejects.toThrow(SaldoAwalError);
    await expect(terapkanSaldoKasAwal(tx as never, Number.NaN, "2026-10-01")).rejects.toThrow(SaldoAwalError);
  });

  it("menolak cutoff tanggal tidak valid (2026-02-31)", async () => {
    const tx = createMockTx();
    await expect(terapkanSaldoKasAwal(tx as never, 50_000_000, "2026-02-31")).rejects.toThrow(SaldoAwalError);
  });

  it("menolak cutoff berformat salah", async () => {
    const tx = createMockTx();
    await expect(terapkanSaldoKasAwal(tx as never, 50_000_000, "invalid-date")).rejects.toThrow(SaldoAwalError);
    await expect(terapkanSaldoKasAwal(tx as never, 50_000_000, "")).rejects.toThrow(SaldoAwalError);
  });
});

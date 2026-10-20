import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockQueryRaw = vi.fn();
const mockFindUnique = vi.fn();
const mockFindMany = vi.fn();
const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockAggregate = vi.fn();
const mockJurnalFindMany = vi.fn();
const mockJurnalCount = vi.fn();
const mockJurnalGroupBy = vi.fn();
const mockRuleCount = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: (...args: unknown[]) => mockQueryRaw(...args),
    kategoriTujuan: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      findMany: (...args: unknown[]) => mockFindMany(...args),
      create: (...args: unknown[]) => mockCreate(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
      delete: (...args: unknown[]) => mockDelete(...args),
      aggregate: (...args: unknown[]) => mockAggregate(...args),
    },
    jurnalNeraca: {
      findMany: (...args: unknown[]) => mockJurnalFindMany(...args),
      count: (...args: unknown[]) => mockJurnalCount(...args),
      groupBy: (...args: unknown[]) => mockJurnalGroupBy(...args),
    },
    categorizationRule: {
      count: (...args: unknown[]) => mockRuleCount(...args),
    },
  },
}));

import {
  clampMonthYear,
  clampPagination,
  createKategori,
  deleteKategori,
  getNeracaPilar,
  getTransaksiKategori,
  isSystemCategory,
  NeracaError,
  parsePilar,
  pilarToLabel,
  pilarToParam,
  slugifyNeracaCategory,
  updateKategori,
} from "@/lib/server/neraca";
import { NeracaKategori } from "@prisma/client";

describe("Neraca Server - pure helpers", () => {
  describe("slugifyNeracaCategory", () => {
    it("converts normal category names to kebab-case", () => {
      expect(slugifyNeracaCategory("Kas Berjalan")).toBe("kas-berjalan");
      expect(slugifyNeracaCategory("Hutang Bank")).toBe("hutang-bank");
      expect(slugifyNeracaCategory("Modal Pemilik")).toBe("modal-pemilik");
      expect(slugifyNeracaCategory("Hutang Operasional Lain")).toBe("hutang-operasional-lain");
    });

    it("applies slug overrides for special system accounts", () => {
      expect(slugifyNeracaCategory("Akumulasi Penyusutan Aset Tetap")).toBe("akumulasi-penyusutan");
      expect(slugifyNeracaCategory("Laba (Rugi) Berjalan diadjust")).toBe("laba-berjalan");
    });

    it("cleans up special characters and whitespace", () => {
      expect(slugifyNeracaCategory("  Hutang (Non-Bank) / Finansial  ")).toBe("hutang-non-bank-finansial");
      expect(slugifyNeracaCategory("Aset & Perlengkapan!")).toBe("aset-perlengkapan");
    });
  });

  describe("parsePilar", () => {
    it("parses valid pilar case-insensitively", () => {
      expect(parsePilar("aset")).toBe(NeracaKategori.ASET);
      expect(parsePilar("ASET")).toBe(NeracaKategori.ASET);
      expect(parsePilar("liabilitas")).toBe(NeracaKategori.LIABILITAS);
      expect(parsePilar("LIABILITAS")).toBe(NeracaKategori.LIABILITAS);
      expect(parsePilar("ekuitas")).toBe(NeracaKategori.EKUITAS);
      expect(parsePilar("EKUITAS")).toBe(NeracaKategori.EKUITAS);
    });

    it("returns null for invalid or empty inputs", () => {
      expect(parsePilar("pendapatan")).toBeNull();
      expect(parsePilar("beban")).toBeNull();
      expect(parsePilar("")).toBeNull();
      expect(parsePilar(null)).toBeNull();
      expect(parsePilar(undefined)).toBeNull();
      expect(parsePilar("xyz")).toBeNull();
    });
  });

  describe("pilarToParam and pilarToLabel", () => {
    it("maps NeracaKategori to url param and display label", () => {
      expect(pilarToParam(NeracaKategori.ASET)).toBe("aset");
      expect(pilarToParam(NeracaKategori.LIABILITAS)).toBe("liabilitas");
      expect(pilarToParam(NeracaKategori.EKUITAS)).toBe("ekuitas");

      expect(pilarToLabel(NeracaKategori.ASET)).toBe("Aset");
      expect(pilarToLabel(NeracaKategori.LIABILITAS)).toBe("Liabilitas");
      expect(pilarToLabel(NeracaKategori.EKUITAS)).toBe("Ekuitas");
    });
  });

  describe("clampPagination", () => {
    it("returns defaults for undefined inputs", () => {
      expect(clampPagination()).toEqual({ page: 1, limit: 50, skip: 0 });
    });

    it("clamps invalid or negative values", () => {
      expect(clampPagination(-1, -10)).toEqual({ page: 1, limit: 1, skip: 0 });
      expect(clampPagination(0, 0)).toEqual({ page: 1, limit: 1, skip: 0 });
      expect(clampPagination(NaN, NaN)).toEqual({ page: 1, limit: 50, skip: 0 });
    });

    it("clamps limit to maximum 100", () => {
      expect(clampPagination(2, 500)).toEqual({ page: 2, limit: 100, skip: 100 });
    });

    it("calculates skip correctly", () => {
      expect(clampPagination(3, 25)).toEqual({ page: 3, limit: 25, skip: 50 });
    });
  });

  describe("clampMonthYear", () => {
    it("clamps month between 1 and 12 and year between 2000 and 2100", () => {
      expect(clampMonthYear(0, 1999)).toEqual({ month: 1, year: 2000 });
      expect(clampMonthYear(15, 3000)).toEqual({ month: 12, year: 2100 });
      expect(clampMonthYear(10, 2026)).toEqual({ month: 10, year: 2026 });
    });

    it("uses fallback Date if inputs undefined", () => {
      const fixedDate = new Date("2026-05-15T00:00:00Z");
      expect(clampMonthYear(undefined, undefined, fixedDate)).toEqual({ month: 5, year: 2026 });
    });
  });

  describe("isSystemCategory", () => {
    it("identifies standard system accounts from AKUN", () => {
      expect(isSystemCategory("Kas Berjalan")).toBe(true);
      expect(isSystemCategory("Aset Tetap")).toBe(true);
      expect(isSystemCategory("Akumulasi Penyusutan Aset Tetap")).toBe(true);
      expect(isSystemCategory("Modal Pemilik")).toBe(true);
      expect(isSystemCategory("Laba Ditahan")).toBe(true);
      expect(isSystemCategory("Laba (Rugi) Berjalan diadjust")).toBe(true);
    });

    it("identifies custom non-system accounts", () => {
      expect(isSystemCategory("Hutang Bank", false)).toBe(false);
      expect(isSystemCategory("Hutang Usaha")).toBe(false);
      expect(isSystemCategory("Dana Cadangan")).toBe(false);
    });

    it("respects isSistem flag if true", () => {
      expect(isSystemCategory("Akun Khusus Lain", true)).toBe(true);
    });
  });
});

describe("Neraca Server - DB and CRUD operations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getNeracaPilar", () => {
    it("rejects invalid pilar with 404", async () => {
      await expect(getNeracaPilar("invalid-pilar")).rejects.toThrowError(NeracaError);
    });

    it("computes saldos and totals for Aset pilar", async () => {
      mockQueryRaw.mockResolvedValueOnce([
        {
          id: "id-kas",
          nama: "Kas Berjalan",
          kategoriNeraca: "ASET",
          saldoNormal: "DEBIT",
          isSistem: true,
          urutan: 1,
          isActive: true,
          d: 1000,
          k: 200,
          dPre: 0,
          kPre: 0,
        },
        {
          id: "id-aset",
          nama: "Aset Tetap",
          kategoriNeraca: "ASET",
          saldoNormal: "DEBIT",
          isSistem: true,
          urutan: 2,
          isActive: true,
          d: 5000,
          k: 0,
          dPre: 0,
          kPre: 0,
        },
        {
          id: "id-susut",
          nama: "Akumulasi Penyusutan Aset Tetap",
          kategoriNeraca: "ASET",
          saldoNormal: "KREDIT",
          isSistem: true,
          urutan: 3,
          isActive: true,
          d: 0,
          k: 1500,
          dPre: 0,
          kPre: 0,
        },
      ]);

      const res = await getNeracaPilar("aset", { month: 10, year: 2026 });
      expect(res.pilar).toBe("aset");
      expect(res.total).toBe(800 + 5000 - 1500); // 4300
      expect(res.items).toHaveLength(3);
      expect(res.items[0].saldo).toBe(800);
      expect(res.items[1].saldo).toBe(5000);
      expect(res.items[2].saldo).toBe(-1500);
      expect(res.items[2].slug).toBe("akumulasi-penyusutan");
    });

    it("handles Laba Berjalan and Laba Ditahan accumulation for Ekuitas", async () => {
      mockQueryRaw.mockResolvedValueOnce([
        {
          id: "id-modal",
          nama: "Modal Pemilik",
          kategoriNeraca: "EKUITAS",
          saldoNormal: "KREDIT",
          isSistem: true,
          urutan: 1,
          isActive: true,
          d: 0,
          k: 10000,
          dPre: 0,
          kPre: 0,
        },
        {
          id: "id-ditahan",
          nama: "Laba Ditahan",
          kategoriNeraca: "EKUITAS",
          saldoNormal: "KREDIT",
          isSistem: true,
          urutan: 2,
          isActive: true,
          d: 0,
          k: 1000,
          dPre: 0,
          kPre: 0,
        },
        {
          id: "id-berjalan",
          nama: "Laba (Rugi) Berjalan diadjust",
          kategoriNeraca: "EKUITAS",
          saldoNormal: "KREDIT",
          isSistem: true,
          urutan: 3,
          isActive: true,
          d: 0,
          k: 5000,
          dPre: 0,
          kPre: 2000, // laba sebelumnya
        },
      ]);

      const res = await getNeracaPilar("ekuitas", { month: 10, year: 2026 });
      expect(res.pilar).toBe("ekuitas");
      // Laba berjalan: 5000 - 2000 = 3000
      // Laba ditahan: 1000 + 2000 = 3000
      // Modal: 10000
      // Total: 16000
      expect(res.total).toBe(16000);
      const ditahan = res.items.find((i) => i.nama === "Laba Ditahan");
      const berjalan = res.items.find((i) => i.nama === "Laba (Rugi) Berjalan diadjust");
      expect(ditahan?.saldo).toBe(3000);
      expect(berjalan?.saldo).toBe(3000);
      expect(berjalan?.slug).toBe("laba-berjalan");
    });
  });

  describe("getTransaksiKategori", () => {
    it("throws 404 if category not found", async () => {
      mockFindUnique.mockResolvedValueOnce(null);
      mockFindMany.mockResolvedValueOnce([]);

      await expect(getTransaksiKategori("unknown-cat")).rejects.toThrowError(NeracaError);
    });

    it("returns formatted transactions and summary", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "cat-123",
        nama: "Hutang Bank",
        kategoriNeraca: "LIABILITAS",
        saldoNormal: "KREDIT",
        urutan: 1,
        isActive: true,
        isSistem: false,
      });

      mockJurnalGroupBy.mockResolvedValueOnce([
        { posisi: "DEBIT", _sum: { nominal: 500000 } },
        { posisi: "KREDIT", _sum: { nominal: 2000000 } },
      ]);

      mockJurnalFindMany.mockResolvedValueOnce([
        {
          id: "j-1",
          grupId: "g-1",
          tanggal: new Date("2026-10-15T00:00:00Z"),
          deskripsi: "Bayar hutang",
          nominal: 500000,
          posisi: "DEBIT",
          sumber: "PENGELUARAN",
          jenisEfek: "UTAMA",
          pemasukanId: null,
          pengeluaranId: "peng-1",
          pindahAkunId: null,
          liabilitasId: null,
          asetId: null,
          penyusutanId: null,
          pemasukan: null,
          pengeluaran: { id: "peng-1", nama: "Bayar cicilan bank" },
        },
      ]);
      mockJurnalCount.mockResolvedValueOnce(1);

      const res = await getTransaksiKategori("cat-123", { year: 2026, month: 10 });
      expect(res.kategori.nama).toBe("Hutang Bank");
      expect(res.ringkasan.totalDebit).toBe(500000);
      expect(res.ringkasan.totalKredit).toBe(2000000);
      expect(res.ringkasan.saldo).toBe(1500000); // K-D
      expect(res.transaksi).toHaveLength(1);
      expect(res.transaksi[0].debit).toBe(500000);
      expect(res.transaksi[0].kredit).toBe(0);
      expect(res.transaksi[0].sumber).toBe("PENGELUARAN");
    });
  });

  describe("createKategori", () => {
    it("validates empty name", async () => {
      await expect(createKategori({ nama: "  ", kategoriNeraca: "ASET" })).rejects.toThrowError(
        "Nama kategori tujuan wajib diisi."
      );
    });

    it("validates invalid pilar", async () => {
      await expect(
        createKategori({ nama: "Test", kategoriNeraca: "BIAYA" as unknown as NeracaKategori })
      ).rejects.toThrowError(NeracaError);
    });

    it("checks duplicate names case-insensitively and returns 409", async () => {
      mockFindMany.mockResolvedValueOnce([{ nama: "Hutang Bank" }]);
      await expect(createKategori({ nama: "hutang bank", kategoriNeraca: "LIABILITAS" })).rejects.toThrowError(
        'Kategori Tujuan "hutang bank" sudah terdaftar.'
      );
    });

    it("creates a new custom category successfully", async () => {
      mockFindMany.mockResolvedValueOnce([]);
      mockAggregate.mockResolvedValueOnce({ _max: { urutan: 5 } });
      mockCreate.mockResolvedValueOnce({
        id: "new-id",
        nama: "Dana Cadangan",
        kategoriNeraca: "EKUITAS",
        saldoNormal: "KREDIT",
        urutan: 6,
        isActive: true,
        isSistem: false,
      });

      const res = await createKategori({ nama: "Dana Cadangan", kategoriNeraca: "EKUITAS" });
      expect(res.nama).toBe("Dana Cadangan");
      expect(res.slug).toBe("dana-cadangan");
      expect(res.urutan).toBe(6);
    });
  });

  describe("updateKategori", () => {
    it("blocks deactivating system accounts with 409", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "sys-kas",
        nama: "Kas Berjalan",
        kategoriNeraca: "ASET",
        saldoNormal: "DEBIT",
        urutan: 1,
        isActive: true,
        isSistem: true,
      });

      await expect(updateKategori("sys-kas", { isActive: false })).rejects.toThrowError(
        'Akun sistem "Kas Berjalan" tidak boleh dinonaktifkan.'
      );
    });

    it("blocks renaming system accounts with 409", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "sys-modal",
        nama: "Modal Pemilik",
        kategoriNeraca: "EKUITAS",
        saldoNormal: "KREDIT",
        urutan: 7,
        isActive: true,
        isSistem: true,
      });

      await expect(updateKategori("sys-modal", { nama: "Modal Utama" })).rejects.toThrowError(
        'Nama akun sistem "Modal Pemilik" tidak boleh diubah.'
      );
    });

    it("updates non-system category name and order", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "custom-1",
        nama: "Hutang Vendor",
        kategoriNeraca: "LIABILITAS",
        saldoNormal: "KREDIT",
        urutan: 10,
        isActive: true,
        isSistem: false,
      });
      mockFindMany.mockResolvedValueOnce([]); // no duplicate
      mockUpdate.mockResolvedValueOnce({
        id: "custom-1",
        nama: "Hutang Supplier",
        kategoriNeraca: "LIABILITAS",
        saldoNormal: "KREDIT",
        urutan: 12,
        isActive: true,
        isSistem: false,
      });
      // getKategoriById mock calls:
      mockFindUnique.mockResolvedValueOnce({
        id: "custom-1",
        nama: "Hutang Supplier",
        kategoriNeraca: "LIABILITAS",
        saldoNormal: "KREDIT",
        urutan: 12,
        isActive: true,
        isSistem: false,
      });
      mockJurnalGroupBy.mockResolvedValueOnce([]);

      const res = await updateKategori("custom-1", { nama: "Hutang Supplier", urutan: 12 });
      expect(res.nama).toBe("Hutang Supplier");
      expect(res.slug).toBe("hutang-supplier");
      expect(res.urutan).toBe(12);
    });
  });

  describe("deleteKategori", () => {
    it("blocks deleting system accounts with 409", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "sys-1",
        nama: "Kas Berjalan",
        isSistem: true,
      });

      await expect(deleteKategori("sys-1")).rejects.toThrowError('Akun sistem "Kas Berjalan" tidak boleh dihapus.');
    });

    it("blocks deleting category if used in journals with 409", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "cat-used",
        nama: "Hutang Bank",
        isSistem: false,
      });
      mockJurnalCount.mockResolvedValueOnce(5);
      mockRuleCount.mockResolvedValueOnce(0);

      await expect(deleteKategori("cat-used")).rejects.toThrowError(
        'Kategori "Hutang Bank" sudah dipakai dalam 5 transaksi jurnal sehingga tidak boleh dihapus'
      );
    });

    it("deletes unused custom category", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "cat-clean",
        nama: "Akun Percobaan",
        isSistem: false,
      });
      mockJurnalCount.mockResolvedValueOnce(0);
      mockRuleCount.mockResolvedValueOnce(0);
      mockDelete.mockResolvedValueOnce({});

      const res = await deleteKategori("cat-clean");
      expect(res.success).toBe(true);
      expect(mockDelete).toHaveBeenCalledWith({ where: { id: "cat-clean" } });
    });
  });
});

import { describe, expect, it } from "vitest";
import {
  isReadOnlyLabaBerjalan,
  validateRuleInput,
} from "@/lib/server/rules-admin";
import type { KategoriTujuanRef } from "@/lib/types/rules";

const mockKategoriList: KategoriTujuanRef[] = [
  { id: "kat-kas", nama: "Kas Berjalan", kategoriNeraca: "ASET", saldoNormal: "DEBIT", isActive: true },
  { id: "kat-aset", nama: "Aset Tetap", kategoriNeraca: "ASET", saldoNormal: "DEBIT", isActive: true },
  { id: "kat-bank", nama: "Hutang Bank", kategoriNeraca: "LIABILITAS", saldoNormal: "KREDIT", isActive: true },
  { id: "kat-laba", nama: "Laba (Rugi) Berjalan diadjust", kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT", isActive: true },
  { id: "kat-nonaktif", nama: "Akun Lama Nonaktif", kategoriNeraca: "ASET", saldoNormal: "DEBIT", isActive: false },
];

const mockDb = {
  kategoriTujuan: {
    findMany: async () => mockKategoriList,
    findUnique: async ({ where }: { where: { id: string } }) =>
      mockKategoriList.find((k) => k.id === where.id) ?? null,
  },
};

describe("isReadOnlyLabaBerjalan", () => {
  it("identifies read-only laba berjalan variations", () => {
    expect(isReadOnlyLabaBerjalan("Laba (Rugi) Berjalan")).toBe(true);
    expect(isReadOnlyLabaBerjalan("laba berjalan")).toBe(true);
    expect(isReadOnlyLabaBerjalan("Laba (Rugi) Berjalan diadjust")).toBe(true);
    expect(isReadOnlyLabaBerjalan("Kas Berjalan")).toBe(false);
    expect(isReadOnlyLabaBerjalan("Hutang Bank")).toBe(false);
  });
});

describe("validateRuleInput", () => {
  it("passes valid rule with TIDAK_BERPENGARUH", async () => {
    const res = await validateRuleInput(
      {
        keyword: "Beli Alat",
        type: "PENGELUARAN",
        targetValue: "Peralatan",
        kategoriTujuanId: "kat-kas",
        logikaPerhitungan: "TIDAK_BERPENGARUH",
        priority: 5,
      },
      mockDb as never,
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.keyword).toBe("Beli Alat");
      expect(res.data.type).toBe("PENGELUARAN");
      expect(res.data.targetValue).toBe("Peralatan");
      expect(res.data.kategoriTujuanId).toBe("kat-kas");
      expect(res.data.kategoriTujuanTerdampakId).toBeNull();
      expect(res.data.priority).toBe(5);
      expect(res.data.isActive).toBe(true);
    }
  });

  it("passes valid rule with 2-side logic and terdampak", async () => {
    const res = await validateRuleInput(
      {
        keyword: "Cicilan BCA",
        type: "PENGELUARAN",
        targetValue: "Hutang Bank",
        kategoriTujuanId: "kat-kas",
        logikaPerhitungan: "MENGURANGI_KATEGORI_LAIN",
        kategoriTujuanTerdampakId: "kat-bank",
        priority: "8",
      },
      mockDb as never,
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.logikaPerhitungan).toBe("MENGURANGI_KATEGORI_LAIN");
      expect(res.data.kategoriTujuanTerdampakId).toBe("kat-bank");
      expect(res.data.priority).toBe(8);
    }
  });

  it("defaults empty targetValue to kategoriTujuan name", async () => {
    const res = await validateRuleInput(
      {
        keyword: "Beli Printer",
        type: "ASET",
        targetValue: "",
        kategoriTujuanId: "kat-aset",
      },
      mockDb as never,
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.targetValue).toBe("Aset Tetap");
    }
  });

  it("rejects missing or blank keyword", async () => {
    const res = await validateRuleInput(
      { keyword: "   ", type: "PENGELUARAN", kategoriTujuanId: "kat-kas" },
      mockDb as never,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/keyword/i);
  });

  it("rejects keyword longer than 191 chars", async () => {
    const res = await validateRuleInput(
      { keyword: "a".repeat(192), type: "PENGELUARAN", kategoriTujuanId: "kat-kas" },
      mockDb as never,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/191/);
  });

  it("rejects invalid upload type", async () => {
    const res = await validateRuleInput(
      { keyword: "Test", type: "INVALID_TYPE", kategoriTujuanId: "kat-kas" },
      mockDb as never,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/tipe/i);
  });

  it("rejects unknown kategoriTujuanId", async () => {
    const res = await validateRuleInput(
      { keyword: "Test", type: "PENGELUARAN", kategoriTujuanId: "kat-not-found" },
      mockDb as never,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/tidak ditemukan/i);
  });

  it("rejects inactive kategoriTujuan", async () => {
    const res = await validateRuleInput(
      { keyword: "Test", type: "PENGELUARAN", kategoriTujuanId: "kat-nonaktif" },
      mockDb as never,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/tidak aktif/i);
  });

  it("rejects read-only laba berjalan as kategoriTujuan", async () => {
    const res = await validateRuleInput(
      { keyword: "Test", type: "PENGELUARAN", kategoriTujuanId: "kat-laba" },
      mockDb as never,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/read-only/i);
  });

  it("rejects 2-side logic without kategoriTujuanTerdampakId", async () => {
    const res = await validateRuleInput(
      {
        keyword: "Test",
        type: "PENGELUARAN",
        kategoriTujuanId: "kat-kas",
        logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
        kategoriTujuanTerdampakId: "",
      },
      mockDb as never,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/terdampak wajib/i);
  });

  it("rejects identical utama and terdampak (anti-circularity)", async () => {
    const res = await validateRuleInput(
      {
        keyword: "Test",
        type: "PENGELUARAN",
        kategoriTujuanId: "kat-kas",
        logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
        kategoriTujuanTerdampakId: "kat-kas",
      },
      mockDb as never,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/tidak boleh sama/i);
  });
});

describe("CRUD operations in rules-admin", () => {
  const store: Record<string, unknown>[] = [];
  const fakeDb = {
    categorizationRule: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const item = {
          id: "rule-1",
          ...data,
          createdAt: new Date("2026-10-20"),
          updatedAt: new Date("2026-10-20"),
          kategoriTujuan: mockKategoriList[0],
          kategoriTujuanTerdampak: null,
        };
        store.push(item);
        return item;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        store.find((s) => s.id === where.id) ?? null,
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const idx = store.findIndex((s) => s.id === where.id);
        if (idx === -1) return null;
        store[idx] = { ...store[idx], ...data, updatedAt: new Date("2026-10-20") };
        return store[idx];
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = store.findIndex((s) => s.id === where.id);
        if (idx === -1) return null;
        const [removed] = store.splice(idx, 1);
        return removed;
      },
      findMany: async () => store,
    },
    kategoriTujuan: mockDb.kategoriTujuan,
  };

  it("creates, updates, toggles, and deletes a rule", async () => {
    const { createRuleAdmin, updateRuleAdmin, toggleRuleActiveAdmin, deleteRuleAdmin } = await import("@/lib/server/rules-admin");

    // 1. Create
    const created = await createRuleAdmin(fakeDb as never, {
      keyword: "Internet",
      type: "PENGELUARAN",
      targetValue: "Beban Internet",
      kategoriTujuanId: "kat-kas",
      logikaPerhitungan: "TIDAK_BERPENGARUH",
      kategoriTujuanTerdampakId: null,
      priority: 5,
      isActive: true,
    });
    expect(created.id).toBe("rule-1");
    expect(created.keyword).toBe("Internet");

    // 2. Update
    const updated = await updateRuleAdmin(fakeDb as never, "rule-1", {
      keyword: "Internet Indihome",
      type: "PENGELUARAN",
      targetValue: "Beban Internet",
      kategoriTujuanId: "kat-kas",
      logikaPerhitungan: "TIDAK_BERPENGARUH",
      kategoriTujuanTerdampakId: null,
      priority: 7,
      isActive: true,
    });
    expect(updated).not.toBeNull();
    expect((updated as { keyword: string }).keyword).toBe("Internet Indihome");

    // 3. Toggle
    const toggled = await toggleRuleActiveAdmin(fakeDb as never, "rule-1", false);
    expect(toggled).not.toBeNull();
    expect((toggled as { isActive: boolean }).isActive).toBe(false);

    // 4. Delete
    const deleted = await deleteRuleAdmin(fakeDb as never, "rule-1");
    expect(deleted).toBe(true);

    // 5. Delete not found
    const deleteAgain = await deleteRuleAdmin(fakeDb as never, "rule-1");
    expect(deleteAgain).toBe(false);
  });
});

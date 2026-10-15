import { describe, it, expect } from "vitest";
import {
  determinePosisiSekunder,
  buildBalancedJurnalEntries,
  calculateSaldoKategori,
} from "@/lib/categorize";
import type { CategorizationRuleFull } from "@/lib/categorize";

describe("Aturan Konvensi Jurnal Neraca Ganda & Keseimbangan Debit/Kredit", () => {
  const tanggal = new Date("2026-03-15T00:00:00.000Z");

  // ── 1. REGRESI & KASUS 1: PINJAMAN MODAL BANK ─────────────────────────────
  it("Kasus 1: Pinjaman Modal Bank (PEMASUKAN -> LIABILITAS) harus KREDIT pada efek sekunder dan total debit = total kredit", () => {
    const rulePinjaman: CategorizationRuleFull = {
      keyword: "pinjaman bank",
      type: "PEMASUKAN",
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
      kategoriNeracaTerdampak: "LIABILITAS",
      kategoriTujuanTerdampak: "Hutang Bank",
      targetValue: "Hutang Bank",
      priority: 10,
    };

    const entries = buildBalancedJurnalEntries(rulePinjaman, 150000000, tanggal, "PEMASUKAN");

    expect(entries).toHaveLength(2);

    // Entri 1: Utama (Kas Berjalan, ASET, DEBIT)
    expect(entries[0].kategoriNeraca).toBe("ASET");
    expect(entries[0].kategoriTujuan).toBe("Kas Berjalan");
    expect(entries[0].posisi).toBe("DEBIT");
    expect(entries[0].nominal).toBe(150000000);

    // Entri 2: Sekunder (Hutang Bank, LIABILITAS, KREDIT) -> REGRESI WAJIB KREDIT
    expect(entries[1].kategoriNeraca).toBe("LIABILITAS");
    expect(entries[1].kategoriTujuan).toBe("Hutang Bank");
    expect(entries[1].posisi).toBe("KREDIT");
    expect(entries[1].nominal).toBe(150000000);

    // Total Debit = Total Kredit (Keseimbangan Jurnal)
    const totalDebit = entries.filter((e) => e.posisi === "DEBIT").reduce((s, e) => s + e.nominal, 0);
    const totalKredit = entries.filter((e) => e.posisi === "KREDIT").reduce((s, e) => s + e.nominal, 0);
    expect(totalDebit).toBe(totalKredit);
    expect(totalDebit).toBe(150000000);
  });

  // ── 2. KASUS 2: BELI ALAT MODAL ──────────────────────────────────────────
  it("Kasus 2: Beli Alat (PENGELUARAN -> ASET) harus DEBIT pada efek sekunder dan total debit = total kredit", () => {
    const ruleBeliAlat: CategorizationRuleFull = {
      keyword: "beli mesin",
      type: "PENGELUARAN",
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
      kategoriNeracaTerdampak: "ASET",
      kategoriTujuanTerdampak: "Aset Tetap",
      targetValue: "Aset Tetap",
      priority: 10,
    };

    const entries = buildBalancedJurnalEntries(ruleBeliAlat, 15000000, tanggal, "PENGELUARAN");

    expect(entries).toHaveLength(2);

    // Entri 1: Utama (Kas Berjalan, ASET, KREDIT)
    expect(entries[0].kategoriNeraca).toBe("ASET");
    expect(entries[0].kategoriTujuan).toBe("Kas Berjalan");
    expect(entries[0].posisi).toBe("KREDIT");
    expect(entries[0].nominal).toBe(15000000);

    // Entri 2: Sekunder (Aset Tetap, ASET, DEBIT)
    expect(entries[1].kategoriNeraca).toBe("ASET");
    expect(entries[1].kategoriTujuan).toBe("Aset Tetap");
    expect(entries[1].posisi).toBe("DEBIT");
    expect(entries[1].nominal).toBe(15000000);

    // Total Debit = Total Kredit (Keseimbangan Jurnal)
    const totalDebit = entries.filter((e) => e.posisi === "DEBIT").reduce((s, e) => s + e.nominal, 0);
    const totalKredit = entries.filter((e) => e.posisi === "KREDIT").reduce((s, e) => s + e.nominal, 0);
    expect(totalDebit).toBe(totalKredit);
    expect(totalDebit).toBe(15000000);
  });

  // ── 3. SEMUA KOMBINASI TYPE X KATEGORI TERDAMPAK ─────────────────────────
  describe("Kombinasi Type x Kategori Terdampak (Selalu Seimbang Total Debit = Total Kredit)", () => {
    it("PEMASUKAN + Setoran Modal (EKUITAS bertambah) -> Utama DEBIT, Sekunder KREDIT", () => {
      const ruleModal: CategorizationRuleFull = {
        keyword: "setor modal",
        type: "PEMASUKAN",
        kategoriNeraca: "ASET",
        kategoriTujuan: "Kas Berjalan",
        logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
        kategoriNeracaTerdampak: "EKUITAS",
        kategoriTujuanTerdampak: "Modal Pemilik",
        targetValue: "Modal",
        priority: 5,
      };
      const entries = buildBalancedJurnalEntries(ruleModal, 50000000, tanggal, "PEMASUKAN");
      expect(entries[0].posisi).toBe("DEBIT");
      expect(entries[1].posisi).toBe("KREDIT");
      expect(entries[0].nominal).toBe(entries[1].nominal);
    });

    it("PEMASUKAN + Penjualan Aset Lama (ASET lain berkurang) -> Utama DEBIT, Sekunder KREDIT", () => {
      const ruleJualAset: CategorizationRuleFull = {
        keyword: "jual inventaris",
        type: "PEMASUKAN",
        kategoriNeraca: "ASET",
        kategoriTujuan: "Kas Berjalan",
        logikaPerhitungan: "MENGURANGI_KATEGORI_LAIN",
        kategoriNeracaTerdampak: "ASET",
        kategoriTujuanTerdampak: "Aset Tetap",
        targetValue: "Aset",
        priority: 5,
      };
      const entries = buildBalancedJurnalEntries(ruleJualAset, 20000000, tanggal, "PEMASUKAN");
      expect(entries[0].posisi).toBe("DEBIT");
      expect(entries[1].posisi).toBe("KREDIT");
      expect(entries[0].nominal).toBe(entries[1].nominal);
    });

    it("PENGELUARAN + Bayar Cicilan Pokok Hutang (LIABILITAS berkurang) -> Utama KREDIT, Sekunder DEBIT", () => {
      const ruleBayarHutang: CategorizationRuleFull = {
        keyword: "cicilan hutang",
        type: "PENGELUARAN",
        kategoriNeraca: "ASET",
        kategoriTujuan: "Kas Berjalan",
        logikaPerhitungan: "MENGURANGI_KATEGORI_LAIN",
        kategoriNeracaTerdampak: "LIABILITAS",
        kategoriTujuanTerdampak: "Hutang Bank",
        targetValue: "Hutang",
        priority: 5,
      };
      const entries = buildBalancedJurnalEntries(ruleBayarHutang, 10000000, tanggal, "PENGELUARAN");
      expect(entries[0].posisi).toBe("KREDIT");
      expect(entries[1].posisi).toBe("DEBIT");
      expect(entries[0].nominal).toBe(entries[1].nominal);
    });

    it("PENGELUARAN + Tarik Prive Pemilik (EKUITAS berkurang) -> Utama KREDIT, Sekunder DEBIT", () => {
      const rulePrive: CategorizationRuleFull = {
        keyword: "prive",
        type: "PENGELUARAN",
        kategoriNeraca: "ASET",
        kategoriTujuan: "Kas Berjalan",
        logikaPerhitungan: "MENGURANGI_KATEGORI_LAIN",
        kategoriNeracaTerdampak: "EKUITAS",
        kategoriTujuanTerdampak: "Modal Pemilik",
        targetValue: "Prive",
        priority: 5,
      };
      const entries = buildBalancedJurnalEntries(rulePrive, 5000000, tanggal, "PENGELUARAN");
      expect(entries[0].posisi).toBe("KREDIT");
      expect(entries[1].posisi).toBe("DEBIT");
      expect(entries[0].nominal).toBe(entries[1].nominal);
    });
  });

  // ── 4. RUMUS SALDO (ASET = DEBIT - KREDIT, LIABILITAS/EKUITAS = KREDIT - DEBIT) ──
  describe("Kalkulasi Saldo Sesuai Konvensi Akuntansi", () => {
    it("ASET dihitung dengan rumus DEBIT - KREDIT", () => {
      const saldo = calculateSaldoKategori("ASET", 150000000, 15000000);
      expect(saldo).toBe(135000000); // 150jt - 15jt = 135jt
    });

    it("LIABILITAS dihitung dengan rumus KREDIT - DEBIT", () => {
      // Hutang bertambah 150jt (KREDIT), belum ada cicilan (DEBIT 0) -> Saldo = +150jt
      const saldo = calculateSaldoKategori("LIABILITAS", 0, 150000000);
      expect(saldo).toBe(150000000);

      // Bayar hutang 10jt (DEBIT) -> Saldo = 150jt (kredit) - 10jt (debit) = 140jt
      const saldoSetelahBayar = calculateSaldoKategori("LIABILITAS", 10000000, 150000000);
      expect(saldoSetelahBayar).toBe(140000000);
    });

    it("EKUITAS dihitung dengan rumus KREDIT - DEBIT", () => {
      // Modal bertambah 50jt (KREDIT), belum ada prive (DEBIT 0) -> Saldo = +50jt
      const saldo = calculateSaldoKategori("EKUITAS", 0, 50000000);
      expect(saldo).toBe(50000000);
    });

    it("Agregasi Kasus 1 + Kasus 2 menghasilkan: Kas Berjalan 135jt, Hutang Bank 150jt, Aset Tetap 15jt", () => {
      // Kasus 1: Pinjam bank 150jt (Kas Berjalan Dr 150jt, Hutang Bank Cr 150jt)
      // Kasus 2: Beli alat 15jt (Kas Berjalan Cr 15jt, Aset Tetap Dr 15jt)
      const kasBerjalanSaldo = calculateSaldoKategori("ASET", 150000000, 15000000);
      const hutangBankSaldo = calculateSaldoKategori("LIABILITAS", 0, 150000000);
      const asetTetapSaldo = calculateSaldoKategori("ASET", 15000000, 0);

      expect(kasBerjalanSaldo).toBe(135000000);
      expect(hutangBankSaldo).toBe(150000000);
      expect(asetTetapSaldo).toBe(15000000);
    });
  });

  // ── 5. VERIFIKASI RANGE FILTER BULAN (0-INDEXED DATE JAVASCRIPT) ───────────
  describe("Verifikasi Parameter Month (0-Indexed)", () => {
    it("month = 2 mencakup tanggal 15 Maret 2026 secara akurat", () => {
      const year = 2026;
      const month = 2; // 0 = Januari, 1 = Februari, 2 = Maret
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0, 23, 59, 59, 999);

      const targetDate = new Date("2026-03-15T10:00:00.000Z");

      expect(start.getMonth()).toBe(2); // Maret
      expect(start.getDate()).toBe(1);
      expect(end.getMonth()).toBe(2); // Maret
      expect(end.getDate()).toBe(31); // 31 Maret

      expect(targetDate.getTime()).toBeGreaterThanOrEqual(start.getTime());
      expect(targetDate.getTime()).toBeLessThanOrEqual(end.getTime());
    });

    it("validasi month menolak angka di luar 0 - 11", () => {
      const isValidMonth = (m: number) => m >= 0 && m <= 11;
      expect(isValidMonth(-1)).toBe(false);
      expect(isValidMonth(0)).toBe(true);  // Januari
      expect(isValidMonth(2)).toBe(true);  // Maret
      expect(isValidMonth(11)).toBe(true); // Desember
      expect(isValidMonth(12)).toBe(false);
    });
  });
});

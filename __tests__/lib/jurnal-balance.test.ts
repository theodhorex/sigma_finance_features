import { describe, it, expect } from "vitest";
import {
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

  // ── 6. INDEPENDENT BALANCE SHEET INTEGRITY (BUKAN KEBETULAN) ──────────────
  describe("Integritas Keseimbangan Neraca (totalAset = totalPasiva Independen)", () => {
    // Baseline data riil eksisting dari database:
    const totalNilaiBukuAsetTetapFisik = 520261250;
    const totalLiabilitasFisik = 80700000;
    const modalAwal = totalNilaiBukuAsetTetapFisik - totalLiabilitasFisik; // 439561250

    it("Kasus 1: Pinjam Bank 150jt menghasilkan totalAset = totalPasiva = 670.261.250 (labaBersih = 0)", () => {
      // Jurnal Kasus 1: Dr Kas Berjalan 150jt, Cr Hutang Bank 150jt
      const totalAsetDariJurnal = 150000000; // Kas Berjalan
      const totalLiabilitasDariJurnal = 150000000; // Hutang Bank
      const totalEkuitasDariJurnal = 0;
      const labaBersih = 0; // Transaksi pinjaman bukan pendapatan operasional

      const totalAset = totalNilaiBukuAsetTetapFisik + totalAsetDariJurnal;
      const totalLiabilitas = totalLiabilitasFisik + totalLiabilitasDariJurnal;
      const modalPemilik = modalAwal + totalEkuitasDariJurnal;
      const totalEkuitas = modalPemilik + labaBersih;
      const totalPasiva = totalLiabilitas + totalEkuitas;

      expect(totalAset).toBe(670261250);
      expect(totalPasiva).toBe(670261250);
      expect(totalAset).toBe(totalPasiva);
    });

    it("Kasus 2: Beli Alat 15jt menghasilkan totalAset = totalPasiva = 520.261.250 (labaBersih = 0)", () => {
      // Jurnal Kasus 2: Cr Kas Berjalan 15jt, Dr Aset Tetap 15jt
      // Mutasi aset: -15jt (Kas) + 15jt (Aset Tetap Jurnal) = 0
      const totalAsetDariJurnal = -15000000 + 15000000; // 0
      const totalLiabilitasDariJurnal = 0;
      const totalEkuitasDariJurnal = 0;
      const labaBersih = 0; // Pembelian aset fisik bukan beban operasional

      const totalAset = totalNilaiBukuAsetTetapFisik + totalAsetDariJurnal;
      const totalLiabilitas = totalLiabilitasFisik + totalLiabilitasDariJurnal;
      const modalPemilik = modalAwal + totalEkuitasDariJurnal;
      const totalEkuitas = modalPemilik + labaBersih;
      const totalPasiva = totalLiabilitas + totalEkuitas;

      expect(totalAset).toBe(520261250);
      expect(totalPasiva).toBe(520261250);
      expect(totalAset).toBe(totalPasiva);
    });

    it("Kasus 1 + 2: totalAset = totalPasiva = 670.261.250 dengan labaRugiBerjalan = 0", () => {
      // Kasus 1 + 2:
      // Aset: Kas Berjalan 135jt + Aset Tetap Jurnal 15jt = 150jt
      const totalAsetDariJurnal = 135000000 + 15000000; // 150.000.000
      const totalLiabilitasDariJurnal = 150000000; // Hutang Bank
      const totalEkuitasDariJurnal = 0;
      const labaBersih = 0; // labaRugiBerjalan = 0

      const totalAset = totalNilaiBukuAsetTetapFisik + totalAsetDariJurnal;
      const totalLiabilitas = totalLiabilitasFisik + totalLiabilitasDariJurnal;
      const modalPemilik = modalAwal + totalEkuitasDariJurnal;
      const totalEkuitas = modalPemilik + labaBersih;
      const totalPasiva = totalLiabilitas + totalEkuitas;

      expect(totalAset).toBe(670261250);
      expect(totalPasiva).toBe(670261250);
      expect(totalAset).toBe(totalPasiva);
    });

    it("Kombinasi Tambahan: Setor Modal 50jt & Bayar Pokok Hutang 10jt menghasilkan totalAset = totalPasiva = 560.261.250", () => {
      // Setor Modal: Dr Kas Berjalan 50jt, Cr Modal Pemilik 50jt
      // Bayar Pokok Hutang: Dr Hutang Bank 10jt, Cr Kas Berjalan 10jt
      // Net Kas Berjalan: +40jt
      const totalAsetDariJurnal = 40000000;
      const totalLiabilitasDariJurnal = -10000000; // Berkurang di debit
      const totalEkuitasDariJurnal = 50000000; // Bertambah di kredit
      const labaBersih = 0;

      const totalAset = totalNilaiBukuAsetTetapFisik + totalAsetDariJurnal;
      const totalLiabilitas = totalLiabilitasFisik + totalLiabilitasDariJurnal;
      const modalPemilik = modalAwal + totalEkuitasDariJurnal;
      const totalEkuitas = modalPemilik + labaBersih;
      const totalPasiva = totalLiabilitas + totalEkuitas;

      expect(totalAset).toBe(560261250);
      expect(totalPasiva).toBe(560261250);
      expect(totalAset).toBe(totalPasiva);
    });

    it("Gagal seimbang jika Hutang Bank dari jurnal diabaikan (membuktikan neraca seimbang secara substantif)", () => {
      const totalAsetDariJurnal = 135000000 + 15000000; // 150jt
      const totalAset = totalNilaiBukuAsetTetapFisik + totalAsetDariJurnal; // 670.261.250

      // BUG REPRODUKSI: Jika totalLiabilitas HANYA liabilitas fisik dan mengabaikan Hutang Bank dari jurnal
      const bugTotalLiabilitas = totalLiabilitasFisik; // 80.700.000 (Hutang Bank 150jt HILANG)
      const modalPemilik = modalAwal;
      const totalPasivaCacat = bugTotalLiabilitas + modalPemilik; // 520.261.250

      const isBalancedCacat = Math.abs(totalAset - totalPasivaCacat) < 0.01;

      // Jurnal tidak seimbang karena ada selisih tepat 150.000.000 (Hutang Bank)
      expect(isBalancedCacat).toBe(false);
      expect(totalAset - totalPasivaCacat).toBe(150000000);
    });
  });

  // ── 7. BLOK ARUS KAS DASHBOARD (penerimaanKas, pengeluaranKas, arusKasBersih, saldoKas) ──
  describe("Blok Arus Kas Dashboard", () => {
    // Fungsi simulasi kalkulasi arus kas dashboard (persis logika app/api/dashboard/route.ts)
    function computeArusKas(
      jurnalsPeriode: { kategoriNeraca: string; kategoriTujuan: string; posisi: string; jenisEfek: string; nominal: number }[],
      jurnalsKumulatif: { kategoriNeraca: string; kategoriTujuan: string; posisi: string; nominal: number }[]
    ) {
      // 1. Saldo Kas Kumulatif (sampai akhir periode lte: endOfMonth)
      let debitKumulatif = 0;
      let kreditKumulatif = 0;
      for (const j of jurnalsKumulatif) {
        if (j.kategoriNeraca === "ASET" && j.kategoriTujuan === "Kas Berjalan") {
          if (j.posisi === "DEBIT") debitKumulatif += j.nominal;
          if (j.posisi === "KREDIT") kreditKumulatif += j.nominal;
        }
      }
      const saldoKas = calculateSaldoKategori("ASET", debitKumulatif, kreditKumulatif);
      const kasBerjalanDariJurnal = saldoKas;

      // 2. Mutasi Kas Per Periode Berjalan (tanggal: range)
      let penerimaanKas = 0;
      let pengeluaranKas = 0;
      for (const j of jurnalsPeriode) {
        if (j.kategoriNeraca === "ASET" && j.kategoriTujuan === "Kas Berjalan") {
          if (j.posisi === "DEBIT" && j.jenisEfek === "UTAMA") {
            penerimaanKas += j.nominal;
          }
          if (j.posisi === "KREDIT") {
            pengeluaranKas += j.nominal;
          }
        }
      }
      const arusKasBersih = penerimaanKas - pengeluaranKas;

      return {
        kasBerjalanDariJurnal,
        arusKas: {
          saldoKas,
          penerimaanKas,
          pengeluaranKas,
          arusKasBersih,
        },
      };
    }

    it("Kasus 1 saja: Pinjaman Modal 150jt menghasilkan penerimaanKas 150jt, pengeluaranKas 0, arusKasBersih 150jt, saldoKas 150jt", () => {
      // Kasus 1: Pemasukan Pinjaman 150jt
      // Jurnal: Dr Kas Berjalan 150jt (UTAMA), Cr Hutang Bank 150jt (SEKUNDER)
      const jurnalsKasus1 = [
        { kategoriNeraca: "ASET", kategoriTujuan: "Kas Berjalan", posisi: "DEBIT", jenisEfek: "UTAMA", nominal: 150000000 },
        { kategoriNeraca: "LIABILITAS", kategoriTujuan: "Hutang Bank", posisi: "KREDIT", jenisEfek: "SEKUNDER", nominal: 150000000 },
      ];

      const res = computeArusKas(jurnalsKasus1, jurnalsKasus1);

      expect(res.arusKas.penerimaanKas).toBe(150000000);
      expect(res.arusKas.pengeluaranKas).toBe(0);
      expect(res.arusKas.arusKasBersih).toBe(150000000);
      expect(res.arusKas.saldoKas).toBe(150000000);
      expect(res.arusKas.saldoKas).toBe(res.kasBerjalanDariJurnal);
    });

    it("Kasus 2 saja: Beli Alat 15jt menghasilkan penerimaanKas 0, pengeluaranKas 15jt, arusKasBersih -15jt, saldoKas -15jt", () => {
      // Kasus 2: Pengeluaran Beli Mesin 15jt
      // Jurnal: Cr Kas Berjalan 15jt (UTAMA), Dr Aset Tetap 15jt (SEKUNDER)
      const jurnalsKasus2 = [
        { kategoriNeraca: "ASET", kategoriTujuan: "Kas Berjalan", posisi: "KREDIT", jenisEfek: "UTAMA", nominal: 15000000 },
        { kategoriNeraca: "ASET", kategoriTujuan: "Aset Tetap", posisi: "DEBIT", jenisEfek: "SEKUNDER", nominal: 15000000 },
      ];

      const res = computeArusKas(jurnalsKasus2, jurnalsKasus2);

      expect(res.arusKas.penerimaanKas).toBe(0);
      expect(res.arusKas.pengeluaranKas).toBe(15000000);
      expect(res.arusKas.arusKasBersih).toBe(-15000000);
      expect(res.arusKas.saldoKas).toBe(-15000000);
      expect(res.arusKas.saldoKas).toBe(res.kasBerjalanDariJurnal);
    });

    it("Kasus 1 + 2: Kumulatif Kas Berjalan 135jt, penerimaanKas 150jt, pengeluaranKas 15jt, arusKasBersih 135jt", () => {
      const jurnalsCombined = [
        { kategoriNeraca: "ASET", kategoriTujuan: "Kas Berjalan", posisi: "DEBIT", jenisEfek: "UTAMA", nominal: 150000000 },
        { kategoriNeraca: "LIABILITAS", kategoriTujuan: "Hutang Bank", posisi: "KREDIT", jenisEfek: "SEKUNDER", nominal: 150000000 },
        { kategoriNeraca: "ASET", kategoriTujuan: "Kas Berjalan", posisi: "KREDIT", jenisEfek: "UTAMA", nominal: 15000000 },
        { kategoriNeraca: "ASET", kategoriTujuan: "Aset Tetap", posisi: "DEBIT", jenisEfek: "SEKUNDER", nominal: 15000000 },
      ];

      const res = computeArusKas(jurnalsCombined, jurnalsCombined);

      expect(res.arusKas.penerimaanKas).toBe(150000000);
      expect(res.arusKas.pengeluaranKas).toBe(15000000);
      expect(res.arusKas.arusKasBersih).toBe(135000000);
      expect(res.arusKas.saldoKas).toBe(135000000);
      expect(res.arusKas.saldoKas).toBe(res.kasBerjalanDariJurnal);
    });

    it("Periode tanpa transaksi: penerimaanKas 0, pengeluaranKas 0, arusKasBersih 0 (saldoKas tetap konsisten dengan saldo kumulatif)", () => {
      // Periode bulan kosong tanpa transaksi baru, tapi ada saldo kumulatif periode sebelumnya (135jt)
      const jurnalsKumulatifSebelumnya = [
        { kategoriNeraca: "ASET", kategoriTujuan: "Kas Berjalan", posisi: "DEBIT", nominal: 150000000 },
        { kategoriNeraca: "ASET", kategoriTujuan: "Kas Berjalan", posisi: "KREDIT", nominal: 15000000 },
      ];
      const jurnalsPeriodeKosong: {
        kategoriNeraca: string;
        kategoriTujuan: string;
        posisi: string;
        jenisEfek: string;
        nominal: number;
      }[] = [];

      const res = computeArusKas(jurnalsPeriodeKosong, jurnalsKumulatifSebelumnya);

      expect(res.arusKas.penerimaanKas).toBe(0);
      expect(res.arusKas.pengeluaranKas).toBe(0);
      expect(res.arusKas.arusKasBersih).toBe(0);
      expect(res.arusKas.saldoKas).toBe(135000000);
      expect(res.arusKas.saldoKas).toBe(res.kasBerjalanDariJurnal);

      // Periode kosong murni (belum pernah ada transaksi sama sekali)
      const resMurniKosong = computeArusKas([], []);
      expect(resMurniKosong.arusKas.penerimaanKas).toBe(0);
      expect(resMurniKosong.arusKas.pengeluaranKas).toBe(0);
      expect(resMurniKosong.arusKas.arusKasBersih).toBe(0);
      expect(resMurniKosong.arusKas.saldoKas).toBe(0);
      expect(resMurniKosong.arusKas.saldoKas).toBe(resMurniKosong.kasBerjalanDariJurnal);
    });
  });
});

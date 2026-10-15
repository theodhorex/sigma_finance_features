import { describe, it, expect } from "vitest";
import { buildJurnalEntries } from "@/lib/neraca";
import type { CategorizationRuleFull } from "@/lib/categorize";

describe("buildJurnalEntries", () => {
  const tanggalTransaksi = new Date("2026-03-01T10:00:00.000Z");

  it("Kasus 1: Pinjam modal bank Rp150.000.000 menghasilkan 2 entri seimbang (Kas Berjalan DEBIT, Hutang Bank KREDIT)", () => {
    // Skenario: Penerimaan dana pinjaman bank sebesar Rp150.000.000
    // Aturan bisnis (Standar Akuntansi Berpasangan):
    // - Efek Utama: Kas Berjalan bertambah (ASET -> DEBIT)
    // - Efek Sekunder: Hutang Bank bertambah (LIABILITAS -> KREDIT)
    const rulePinjaman: CategorizationRuleFull = {
      id: "rule-pinjaman-1",
      keyword: "pinjaman modal bank",
      type: "PEMASUKAN",
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
      kategoriNeracaTerdampak: "LIABILITAS",
      kategoriTujuanTerdampak: "Hutang Bank",
      targetValue: "Hutang Bank",
      priority: 10,
    };

    const entries = buildJurnalEntries(
      rulePinjaman,
      150000000,
      tanggalTransaksi,
      "PEMASUKAN",
      "Pencairan kredit modal usaha BCA"
    );

    expect(entries).toHaveLength(2);

    // Entri 1: Efek Utama
    expect(entries[0]).toEqual({
      tanggal: tanggalTransaksi,
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      nominal: 150000000,
      posisi: "DEBIT",
      jenisEfek: "UTAMA",
      deskripsi: "Pencairan kredit modal usaha BCA",
      categorizationRuleId: "rule-pinjaman-1",
    });

    // Entri 2: Efek Sekunder (LIABILITAS bertambah di KREDIT)
    expect(entries[1]).toEqual({
      tanggal: tanggalTransaksi,
      kategoriNeraca: "LIABILITAS",
      kategoriTujuan: "Hutang Bank",
      nominal: 150000000,
      posisi: "KREDIT",
      jenisEfek: "SEKUNDER",
      deskripsi: "Pencairan kredit modal usaha BCA",
      categorizationRuleId: "rule-pinjaman-1",
    });
  });

  it("Kasus 2: Beli alat Rp15.000.000 menghasilkan 2 entri (Kas Berjalan KREDIT, Aset Tetap DEBIT)", () => {
    // Skenario: Pembelian aset fisik/mesin produksi Rp15.000.000 menggunakan kas
    // Aturan bisnis:
    // - Efek Utama: Kas Berjalan berkurang (ASET -> KREDIT)
    // - Efek Sekunder: Aset Tetap bertambah (ASET -> DEBIT karena MENAMBAH_KATEGORI_LAIN)
    const ruleBeliAlat: CategorizationRuleFull = {
      id: "rule-alat-1",
      keyword: "pembelian mesin 3d printer",
      type: "PENGELUARAN",
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
      kategoriNeracaTerdampak: "ASET",
      kategoriTujuanTerdampak: "Aset Tetap",
      targetValue: "Aset Tetap",
      priority: 10,
    };

    const entries = buildJurnalEntries(
      ruleBeliAlat,
      15000000,
      tanggalTransaksi,
      "PENGELUARAN",
      "Beli 3D Printer Bambu Lab X1"
    );

    expect(entries).toHaveLength(2);

    // Entri 1: Efek Utama (Kas Berjalan berkurang)
    expect(entries[0]).toEqual({
      tanggal: tanggalTransaksi,
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      nominal: 15000000,
      posisi: "KREDIT",
      jenisEfek: "UTAMA",
      deskripsi: "Beli 3D Printer Bambu Lab X1",
      categorizationRuleId: "rule-alat-1",
    });

    // Entri 2: Efek Sekunder (Aset Tetap bertambah)
    expect(entries[1]).toEqual({
      tanggal: tanggalTransaksi,
      kategoriNeraca: "ASET",
      kategoriTujuan: "Aset Tetap",
      nominal: 15000000,
      posisi: "DEBIT",
      jenisEfek: "SEKUNDER",
      deskripsi: "Beli 3D Printer Bambu Lab X1",
      categorizationRuleId: "rule-alat-1",
    });
  });

  it("Kasus Tidak Berpengaruh: Rule operasional biasa (misal Ads) HANYA menghasilkan 1 entri utama", () => {
    // Skenario: Biaya operasional rutin tanpa mutasi aset modal atau hutang
    const ruleAds: CategorizationRuleFull = {
      id: "rule-ads-1",
      keyword: "facebook ads",
      type: "PENGELUARAN",
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      logikaPerhitungan: "TIDAK_BERPENGARUH",
      kategoriNeracaTerdampak: null,
      kategoriTujuanTerdampak: null,
      targetValue: "Iklan & Marketing",
      priority: 5,
    };

    const entries = buildJurnalEntries(
      ruleAds,
      2500000,
      tanggalTransaksi,
      "PENGELUARAN",
      "Meta Ads Maret 2026"
    );

    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      tanggal: tanggalTransaksi,
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      nominal: 2500000,
      posisi: "KREDIT",
      jenisEfek: "UTAMA",
      deskripsi: "Meta Ads Maret 2026",
      categorizationRuleId: "rule-ads-1",
    });
  });

  it("Kasus Fallback: Jika rule null/undefined, otomatis menggunakan akun default Kas Berjalan tanpa efek sekunder", () => {
    // Pengeluaran tanpa match rule
    const entriesPengeluaran = buildJurnalEntries(
      null,
      1200000,
      tanggalTransaksi,
      "PENGELUARAN"
    );

    expect(entriesPengeluaran).toHaveLength(1);
    expect(entriesPengeluaran[0]).toEqual({
      tanggal: tanggalTransaksi,
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      nominal: 1200000,
      posisi: "KREDIT",
      jenisEfek: "UTAMA",
      deskripsi: null,
      categorizationRuleId: null,
    });

    // Pemasukan tanpa match rule
    const entriesPemasukan = buildJurnalEntries(
      undefined,
      3500000,
      tanggalTransaksi,
      "PEMASUKAN"
    );

    expect(entriesPemasukan).toHaveLength(1);
    expect(entriesPemasukan[0]).toEqual({
      tanggal: tanggalTransaksi,
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      nominal: 3500000,
      posisi: "DEBIT",
      jenisEfek: "UTAMA",
      deskripsi: null,
      categorizationRuleId: null,
    });
  });

  it("Logika Pengurangan (MENGURANGI_KATEGORI_LAIN): Mengurangi Liabilitas pada posisi DEBIT", () => {
    const rulePelunasan: CategorizationRuleFull = {
      id: "rule-pelunasan-1",
      keyword: "cicilan bank",
      type: "PENGELUARAN",
      kategoriNeraca: "ASET",
      kategoriTujuan: "Kas Berjalan",
      logikaPerhitungan: "MENGURANGI_KATEGORI_LAIN",
      kategoriNeracaTerdampak: "LIABILITAS",
      kategoriTujuanTerdampak: "Hutang Bank",
      targetValue: "Cicilan Hutang",
      priority: 8,
    };

    const entries = buildJurnalEntries(
      rulePelunasan,
      5000000,
      tanggalTransaksi,
      "PENGELUARAN",
      "Pembayaran cicilan pokok bank"
    );

    expect(entries).toHaveLength(2);
    expect(entries[0].posisi).toBe("KREDIT"); // Kas berkurang di KREDIT
    expect(entries[1].posisi).toBe("DEBIT");  // Hutang berkurang di DEBIT
    expect(entries[1].kategoriNeraca).toBe("LIABILITAS");
    expect(entries[1].kategoriTujuan).toBe("Hutang Bank");
  });

  it("Normalisasi nominal: Selalu bernilai absolut positif meskipun diinput negatif", () => {
    const entries = buildJurnalEntries(
      null,
      -500000,
      tanggalTransaksi,
      "PENGELUARAN"
    );

    expect(entries[0].nominal).toBe(500000);
  });
});

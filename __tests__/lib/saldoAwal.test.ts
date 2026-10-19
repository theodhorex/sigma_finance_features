import { describe, it, expect } from "vitest";
import {
  buildSaldoAwalAset,
  buildSaldoAwalLiabilitas,
  buildSaldoAwalKas,
  buildPenyusutanBulanan,
  buildBayarLiabilitas,
  isBalanced,
} from "@/lib/saldoAwal";

const cutoff = new Date(2026, 0, 31, 23, 59, 59);

const aset = [
  { hargaBeli: 12_000_000, nilaiResidu: 0, umurEkonomisThn: 4, tahunPembelian: new Date(2025, 0, 1) },
  { hargaBeli: 5_000_000, nilaiResidu: null, umurEkonomisThn: null, tahunPembelian: null }, // belum lengkap
];

describe("saldo awal", () => {
  it("aset: Dr Aset Tetap = Cr Akumulasi + Cr Modal (seimbang)", () => {
    const e = buildSaldoAwalAset(aset, cutoff);
    expect(e.find((x) => x.kategoriTujuan === "Aset Tetap")?.nominal).toBe(17_000_000);
    const akum = e.find((x) => x.kategoriTujuan === "Akumulasi Penyusutan Aset Tetap")!.nominal;
    const modal = e.find((x) => x.kategoriTujuan === "Modal Pemilik")!.nominal;
    expect(akum + modal).toBe(17_000_000);
    expect(isBalanced(e)).toBe(true);
    expect(e.every((x) => x.sumber === "SALDO_AWAL")).toBe(true);
  });

  it("aset kosong tidak menghasilkan jurnal", () => {
    expect(buildSaldoAwalAset([], cutoff)).toEqual([]);
  });

  it("liabilitas: jumlah per kategori, abaikan sisa 0, seimbang dengan Modal", () => {
    const e = buildSaldoAwalLiabilitas(
      [
        { kategori: "Hutang Bank", sisa: 100, mataUang: "IDR" },
        { kategori: "Hutang Bank", sisa: 50, mataUang: "IDR" },
        { kategori: "Hutang Usaha", sisa: 25, mataUang: "IDR" },
        { kategori: "Hutang Usaha", sisa: 0, mataUang: "IDR" },
      ],
      cutoff
    );
    expect(e.filter((x) => x.kategoriNeraca === "LIABILITAS")).toHaveLength(2);
    expect(e.find((x) => x.kategoriTujuan === "Hutang Bank")?.nominal).toBe(150);
    expect(e.find((x) => x.kategoriTujuan === "Modal Pemilik")).toMatchObject({ nominal: 175, posisi: "DEBIT" });
    expect(isBalanced(e)).toBe(true);
  });

  it("kas awal seimbang, dan negatif membalik arah", () => {
    expect(isBalanced(buildSaldoAwalKas(1000, cutoff))).toBe(true);
    expect(buildSaldoAwalKas(-1000, cutoff)[0].posisi).toBe("KREDIT");
    expect(buildSaldoAwalKas(0, cutoff)).toEqual([]);
  });

  it("penyusutan bulanan: 0 s.d. cutoff, 250rb/bulan setelahnya, seimbang", () => {
    expect(buildPenyusutanBulanan(aset, 2026, 0, cutoff)).toEqual([]);
    const e = buildPenyusutanBulanan(aset, 2026, 1, cutoff); // Februari 2026
    expect(e).toHaveLength(2);
    expect(e[0].nominal).toBe(250_000);
    expect(isBalanced(e)).toBe(true);
  });

  it("bayar liabilitas: Dr Hutang / Cr Kas", () => {
    const e = buildBayarLiabilitas("Hutang Bank", 100, new Date(), "Pinjaman A");
    expect(isBalanced(e)).toBe(true);
    expect(e.find((x) => x.kategoriNeraca === "ASET")?.posisi).toBe("KREDIT");
  });

  it("rekonsiliasi aset: aset yang sudah masuk lewat pengeluaran tidak dihitung dua kali", () => {
    // file: 17jt; jurnal transaksi sudah mencatat Dr Aset Tetap 15jt
    const existing = new Map([["ASET:Aset Tetap", 15_000_000]]);
    const e = buildSaldoAwalAset(aset, cutoff, existing);
    expect(e.find((x) => x.kategoriTujuan === "Aset Tetap")).toMatchObject({ nominal: 2_000_000, posisi: "DEBIT" });
    expect(isBalanced(e)).toBe(true);
  });

  it("rekonsiliasi aset: saldo jurnal lebih besar dari file menghasilkan koreksi KREDIT", () => {
    const existing = new Map([["ASET:Aset Tetap", 20_000_000]]);
    const e = buildSaldoAwalAset(aset, cutoff, existing);
    expect(e.find((x) => x.kategoriTujuan === "Aset Tetap")).toMatchObject({ nominal: 3_000_000, posisi: "KREDIT" });
    expect(isBalanced(e)).toBe(true);
  });

  it("rekonsiliasi liabilitas: hutang dari pemasukan dikurangi dari target; kategori lain di-nol-kan", () => {
    const existing = new Map([
      ["LIABILITAS:Hutang Bank", -150], // sudah Cr 150 dari transaksi
      ["LIABILITAS:Hutang Usaha", -40], // tidak ada di file -> target 0
    ]);
    const e = buildSaldoAwalLiabilitas(
      [{ kategori: "Hutang Bank", sisa: 200, mataUang: "IDR" }],
      cutoff,
      existing,
      ["Hutang Bank", "Hutang Usaha"]
    );
    expect(e.find((x) => x.kategoriTujuan === "Hutang Bank")).toMatchObject({ nominal: 50, posisi: "KREDIT" });
    expect(e.find((x) => x.kategoriTujuan === "Hutang Usaha")).toMatchObject({ nominal: 40, posisi: "DEBIT" });
    expect(isBalanced(e)).toBe(true);
  });

  it("rekonsiliasi: file sama dengan jurnal -> tidak ada entri baru", () => {
    const existing = new Map([["LIABILITAS:Hutang Bank", -200]]);
    expect(
      buildSaldoAwalLiabilitas([{ kategori: "Hutang Bank", sisa: 200, mataUang: "IDR" }], cutoff, existing)
    ).toEqual([]);
  });
});

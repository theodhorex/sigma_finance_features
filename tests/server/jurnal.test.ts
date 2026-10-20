import { describe, expect, it } from "vitest";
import {
  AKUN, JurnalError, isSeimbang, jurnalLiabilitas, jurnalPenyusutan, jurnalPerolehanAset, jurnalToRows, jurnalTransaksiKas, jurnalTransfer,
  postJurnal, totalDebitKredit, type JurnalRow,
} from "@/lib/server/jurnal";
import type { AkunRef, RuleLengkap } from "@/lib/server/types";

const akun = (nama: string, kategoriNeraca: AkunRef["kategoriNeraca"], saldoNormal: AkunRef["saldoNormal"]): AkunRef => ({ id: `id-${nama}`, nama, kategoriNeraca, saldoNormal });
const KAS = akun(AKUN.KAS, "ASET", "DEBIT");
const ASET_TETAP = akun(AKUN.ASET_TETAP, "ASET", "DEBIT");
const HUTANG = akun("Hutang Bank", "LIABILITAS", "KREDIT");
const MODAL = akun(AKUN.MODAL, "EKUITAS", "KREDIT");
const peta = new Map([KAS, ASET_TETAP, HUTANG, MODAL, akun(AKUN.LABA_BERJALAN, "EKUITAS", "KREDIT"), akun(AKUN.AKUMULASI, "ASET", "KREDIT")].map((a) => [a.nama, a]));
const T = new Date(Date.UTC(2026, 9, 5));
const rule = (p: Partial<RuleLengkap>): RuleLengkap => ({ id: "r1", keyword: "k", type: "PEMASUKAN", targetValue: "x", priority: 1, logika: "TIDAK_BERPENGARUH", tujuan: KAS, terdampak: null, ...p });

describe("jurnalTransaksiKas", () => {
  it("pemasukan operasional: Dr Kas / Cr Laba Berjalan, seimbang", () => {
    const g = jurnalTransaksiKas({ tipe: "PEMASUKAN", id: "p1", tanggal: T, nominal: 1000, deskripsi: "jual", rule: null });
    expect(g.lines.map((l) => [l.akun, l.posisi, l.jenisEfek])).toEqual([[AKUN.KAS, "DEBIT", "UTAMA"], [AKUN.LABA_BERJALAN, "KREDIT", "SEKUNDER"]]);
    expect(g.source).toEqual({ pemasukanId: "p1" });
    expect(isSeimbang(g.lines)).toBe(true);
  });
  it("pengeluaran operasional: Dr Laba Berjalan / Cr Kas", () => {
    const g = jurnalTransaksiKas({ tipe: "PENGELUARAN", id: "x1", tanggal: T, nominal: 250.5, deskripsi: "beli", rule: rule({ type: "PENGELUARAN" }) });
    expect(g.lines.map((l) => l.posisi)).toEqual(["KREDIT", "DEBIT"]);
    expect(g.lines[0].categorizationRuleId).toBe("r1");
    expect(totalDebitKredit(g.lines)).toEqual({ debit: 250.5, kredit: 250.5 });
  });
  it("kasus 1: pinjaman bank (pemasukan MENAMBAH liabilitas) -> Dr Kas / Cr Hutang", () => {
    const g = jurnalTransaksiKas({ tipe: "PEMASUKAN", id: "p2", tanggal: T, nominal: 150_000_000, deskripsi: "pinjaman", rule: rule({ logika: "MENAMBAH_KATEGORI_LAIN", terdampak: HUTANG }) });
    expect(g.lines.map((l) => [l.akun, l.posisi])).toEqual([[AKUN.KAS, "DEBIT"], ["Hutang Bank", "KREDIT"]]);
  });
  it("kasus 2: beli aset (pengeluaran MENAMBAH aset) -> Dr Aset Tetap / Cr Kas", () => {
    const g = jurnalTransaksiKas({ tipe: "PENGELUARAN", id: "x2", tanggal: T, nominal: 15_000_000, deskripsi: "mesin", rule: rule({ type: "PENGELUARAN", logika: "MENAMBAH_KATEGORI_LAIN", terdampak: ASET_TETAP }) });
    expect(g.lines.map((l) => [l.akun, l.posisi])).toEqual([[AKUN.KAS, "KREDIT"], ["Aset Tetap", "DEBIT"]]);
  });
  it("bayar pokok hutang (pengeluaran MENGURANGI liabilitas) -> Dr Hutang / Cr Kas", () => {
    const g = jurnalTransaksiKas({ tipe: "PENGELUARAN", id: "x3", tanggal: T, nominal: 10, deskripsi: "bayar", rule: rule({ type: "PENGELUARAN", logika: "MENGURANGI_KATEGORI_LAIN", terdampak: HUTANG }) });
    expect(g.lines.map((l) => l.posisi)).toEqual(["KREDIT", "DEBIT"]);
  });
  it("menolak jurnal tak seimbang & nominal tak valid", () => {
    // pemasukan yang MENAMBAH aset lain = Dr Kas + Dr Aset -> tidak seimbang
    expect(() => jurnalTransaksiKas({ tipe: "PEMASUKAN", id: "p", tanggal: T, nominal: 5, deskripsi: "", rule: rule({ logika: "MENAMBAH_KATEGORI_LAIN", terdampak: ASET_TETAP }) })).toThrow(JurnalError);
    expect(() => jurnalTransaksiKas({ tipe: "PEMASUKAN", id: "p", tanggal: T, nominal: 0, deskripsi: "", rule: null })).toThrow(JurnalError);
    expect(() => jurnalTransaksiKas({ tipe: "PEMASUKAN", id: "p", tanggal: T, nominal: Number.NaN, deskripsi: "", rule: null })).toThrow(JurnalError);
  });
});

describe("jurnal sumber lain selalu seimbang", () => {
  it("transfer (netral) dan transfer lintas kurs (selisih ke laba berjalan)", () => {
    const a = jurnalTransfer({ id: "t1", tanggal: T, dariAkun: "BCA", keAkun: "BNI", nominalKeluar: 100, nominalMasuk: 100 });
    expect(a.lines).toHaveLength(2);
    const b = jurnalTransfer({ id: "t2", tanggal: T, dariAkun: "BCA", keAkun: "PayPal", nominalKeluar: 100, nominalMasuk: 98.5 });
    expect(isSeimbang(b.lines)).toBe(true);
    expect(b.lines[2]).toMatchObject({ akun: AKUN.LABA_BERJALAN, posisi: "DEBIT", nominal: 1.5 });
  });
  it("liabilitas, perolehan aset, penyusutan", () => {
    for (const g of [
      jurnalLiabilitas({ id: "l", tanggal: T, kategori: "Hutang Bank", sisa: 130_000_000, nama: "KPR" }),
      jurnalPerolehanAset({ id: "a", tanggal: T, hargaBeli: 10_500_000, nama: "Kamera" }),
      jurnalPenyusutan({ id: "s", tanggal: T, nominal: 157_500, nama: "Kamera" }),
    ]) expect(isSeimbang(g.lines)).toBe(true);
    expect(jurnalPenyusutan({ id: "s", tanggal: T, nominal: 1, nama: "x" }).lines.map((l) => [l.akun, l.posisi])).toEqual([[AKUN.AKUMULASI, "KREDIT"], [AKUN.MODAL, "DEBIT"]]);
  });
});

describe("persistensi", () => {
  it("jurnalToRows menyetel tepat satu FK sumber & menolak akun tak dikenal", () => {
    const g = jurnalTransaksiKas({ tipe: "PEMASUKAN", id: "p1", tanggal: T, nominal: 10, deskripsi: "x", rule: null });
    const rows = jurnalToRows([g], peta);
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      const fk = [r.pemasukanId, r.pengeluaranId, r.pindahAkunId, r.liabilitasId, r.asetId, r.penyusutanId].filter(Boolean);
      expect(fk).toEqual(["p1"]);
      expect(r.grupId).toBe(g.grupId);
    }
    expect(() => jurnalToRows([g], new Map())).toThrow(/tidak ditemukan/);
  });
  it("postJurnal memecah createMany per 500 baris", async () => {
    const groups = Array.from({ length: 600 }, (_, i) => jurnalTransaksiKas({ tipe: "PEMASUKAN", id: `p${i}`, tanggal: T, nominal: 1, deskripsi: "", rule: null }));
    const batches: number[] = [];
    const n = await postJurnal({ jurnalNeraca: { createMany: async ({ data }: { data: JurnalRow[] }) => { batches.push(data.length); } } }, groups, peta);
    expect(n).toBe(1200);
    expect(batches).toEqual([500, 500, 200]);
  });
});

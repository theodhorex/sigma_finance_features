import { describe, expect, it } from "vitest";
import { kategorikan, matchRule, posisiSekunder, saldoTampil } from "@/lib/server/categorize";

const r = (keyword: string, priority: number, type = "PENGELUARAN" as const, targetValue = keyword) => ({ keyword, priority, type, targetValue });

describe("matchRule", () => {
  it("case-insensitive substring", () => {
    expect(matchRule("Bayar INTERNET kantor", [r("internet", 1)])?.keyword).toBe("internet");
  });
  it("prioritas tertinggi menang, lalu keyword terpanjang", () => {
    expect(matchRule("iklan meta ads", [r("iklan", 7), r("meta ads", 8)])?.keyword).toBe("meta ads");
    expect(matchRule("kirim jnt express", [r("jnt", 6), r("jnt express", 6)])?.keyword).toBe("jnt express");
  });
  it("memfilter tipe, mengabaikan keyword kosong, null bila tak cocok", () => {
    expect(matchRule("gaji", [r("gaji", 1, "PEMASUKAN" as never)], "PENGELUARAN")).toBeNull();
    expect(matchRule("apa saja", [r("", 9)])).toBeNull();
    expect(matchRule("xyz", [r("abc", 1)])).toBeNull();
    expect(matchRule(null, [r("abc", 1)])).toBeNull();
  });
});

describe("kategorikan", () => {
  it("mengisi hanya bila kosong", () => {
    const rules = [r("honor", 8, "PENGELUARAN", "Beban Gaji")];
    expect(kategorikan("", "Honor teknisi", rules, "PENGELUARAN")).toMatchObject({ nilai: "Beban Gaji", diterapkan: true });
    expect(kategorikan("Manual", "Honor teknisi", rules, "PENGELUARAN")).toMatchObject({ nilai: "Manual", diterapkan: false });
    expect(kategorikan("", "tidak cocok", rules, "PENGELUARAN")).toMatchObject({ nilai: "", diterapkan: false, rule: null });
  });
});

describe("posisi & saldo", () => {
  it("posisi sekunder mengikuti saldo normal akun terdampak", () => {
    expect(posisiSekunder("KREDIT", "MENAMBAH_KATEGORI_LAIN")).toBe("KREDIT"); // hutang bertambah
    expect(posisiSekunder("KREDIT", "MENGURANGI_KATEGORI_LAIN")).toBe("DEBIT"); // hutang berkurang
    expect(posisiSekunder("DEBIT", "MENAMBAH_KATEGORI_LAIN")).toBe("DEBIT"); // aset bertambah
    expect(posisiSekunder("DEBIT", "MENGURANGI_KATEGORI_LAIN")).toBe("KREDIT");
  });
  it("saldo tampil: aset D-K, liabilitas/ekuitas K-D, kontra-akun negatif", () => {
    expect(saldoTampil("ASET", "DEBIT", 100, 30)).toBe(70);
    expect(saldoTampil("LIABILITAS", "KREDIT", 10, 110)).toBe(100);
    expect(saldoTampil("EKUITAS", "KREDIT", 0, 50)).toBe(50);
    expect(saldoTampil("ASET", "KREDIT", 0, 40)).toBe(-40); // akumulasi penyusutan
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { parseUpdateAsetBody } from "@/lib/server/aset-input";
import { validateAndDetectChanges } from "@/lib/server/aset";

const sekarang = {
  namaAset: "Laptop", kode: null, noSeri: null, spesifikasi: null, lokasi: null, supplier: null,
  hargaBeli: 1000, tahunPembelian: null, umurEkonomisThn: null, nilaiResidu: null, keterangan: null, imageUrl: null,
};

describe("parseUpdateAsetBody", () => {
  it("mengabaikan field yang tidak dikirim", () => {
    expect(parseUpdateAsetBody({})).toEqual({});
  });

  it("menerima angka dan angka berbentuk teks", () => {
    expect(parseUpdateAsetBody({ hargaBeli: "1500.5", umurEkonomisThn: 4, nilaiResidu: "" })).toEqual({
      hargaBeli: 1500.5, umurEkonomisThn: 4, nilaiResidu: null,
    });
  });

  it("menolak harga beli kosong, bukan angka, atau bertipe salah", () => {
    for (const v of ["", "  ", "abc", true, [], {}, NaN, Infinity]) {
      expect(() => parseUpdateAsetBody({ hargaBeli: v })).toThrow(/hargaBeli/);
    }
  });

  it("menolak teks bertipe salah dan teks terlalu panjang", () => {
    expect(() => parseUpdateAsetBody({ namaAset: 5 })).toThrow(/namaAset/);
    expect(() => parseUpdateAsetBody({ lokasi: {} })).toThrow(/lokasi/);
    expect(() => parseUpdateAsetBody({ keterangan: "x".repeat(5001) })).toThrow(/terlalu panjang/);
  });

  it("null pada field teks berarti dikosongkan", () => {
    expect(parseUpdateAsetBody({ lokasi: null, tahunPembelian: null })).toEqual({ lokasi: null, tahunPembelian: null });
  });
});

describe("validateAndDetectChanges - imageUrl", () => {
  it("menerima http dan https, menolak skema lain", () => {
    expect(validateAndDetectChanges(sekarang, { imageUrl: "https://contoh.id/a.png" }).data.imageUrl).toBe("https://contoh.id/a.png");
    for (const u of ["javascript:alert(1)", "data:text/html,x", "ftp://x/a.png", "//x/a.png"]) {
      expect(() => validateAndDetectChanges(sekarang, { imageUrl: u })).toThrow(/http/);
    }
  });
});

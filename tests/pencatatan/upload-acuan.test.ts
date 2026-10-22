import { describe, expect, it } from "vitest";
import { ACUAN_HINT, acuanCards, isAcuanType, normalizeAcuan } from "@/app/pencatatan/upload-helpers";

describe("normalizeAcuan", () => {
  it("respons lama tanpa field baru -> 0 dan daftar kosong", () => {
    expect(normalizeAcuan({ totalRows: 3 })).toEqual({ diperbarui: 0, tanpaPerubahan: 0, asetDidaftarkan: 0, peringatan: [] });
  });
  it("membaca field baru dan membuang peringatan yang tidak valid", () => {
    const r = normalizeAcuan({ diperbarui: 2, tanpaPerubahan: 4, asetDidaftarkan: 1, peringatan: [{ baris: 3, pesan: "x" }] });
    expect(r).toMatchObject({ diperbarui: 2, tanpaPerubahan: 4, asetDidaftarkan: 1 });
    expect(r.peringatan).toEqual([{ baris: 3, pesan: "x" }]);
    expect(normalizeAcuan({ peringatan: [{ baris: "a" }], diperbarui: "2" }).peringatan).toEqual([]);
    expect(normalizeAcuan({ diperbarui: "2" }).diperbarui).toBe(0);
  });
});

describe("acuanCards", () => {
  it("selalu menampilkan Baru, menyembunyikan kartu bernilai 0", () => {
    expect(acuanCards(0, normalizeAcuan({})).map((c) => c.label)).toEqual(["Baru"]);
  });
  it("menampilkan semua kartu yang bernilai > 0 sesuai urutan", () => {
    const cards = acuanCards(5, normalizeAcuan({ diperbarui: 1, tanpaPerubahan: 2, asetDidaftarkan: 3 }));
    expect(cards.map((c) => [c.label, c.value])).toEqual([["Baru", 5], ["Diperbarui", 1], ["Tanpa perubahan", 2], ["Terdaftar sebagai aset", 3]]);
  });
});

describe("isAcuanType", () => {
  it("hanya Aset dan Liabilitas", () => {
    expect(isAcuanType("ASET")).toBe(true);
    expect(isAcuanType("LIABILITAS")).toBe(true);
    for (const t of ["PEMASUKAN", "PENGELUARAN", "PINDAH_AKUN"] as const) expect(isAcuanType(t)).toBe(false);
    expect(ACUAN_HINT).toMatch(/^Berkas ini dipakai sebagai acuan\./);
  });
});

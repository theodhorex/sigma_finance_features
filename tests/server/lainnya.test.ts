import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { jadwalPenyusutan, nilaiBuku } from "@/lib/server/depresiasi";
import { assignFingerprints, computeFingerprint } from "@/lib/server/fingerprint";
import { toJakartaDate, monthBounds } from "@/lib/server/dates";
import { toCsv } from "@/lib/server/csv";
import { deterministicId } from "@/lib/server/ids";
import { parseAngka, parsePemasukan, parsePengeluaran } from "@/lib/server/parsers";
import { siapkanUpload, type KonteksUpload } from "@/lib/server/upload";
import { intParam, entityParam, ParamError } from "@/lib/server/params";
import type { AkunRef } from "@/lib/server/types";

const d = (y: number, m: number, dd: number) => new Date(Date.UTC(y, m - 1, dd));

describe("penyusutan", () => {
  it("garis lurus, bulan beli penuh, jumlah jadwal = harga - residu", () => {
    const a = { hargaBeli: 10_500_000, nilaiResidu: 1_050_000, umurEkonomisThn: 5, tahunPembelian: d(2024, 1, 1) };
    const j = jadwalPenyusutan(a, 2026, 10);
    expect(j).toHaveLength(34);
    expect(j[0]).toMatchObject({ tahun: 2024, bulan: 1, nominal: 157_500 });
    expect(jadwalPenyusutan(a, 2099, 12)).toHaveLength(60);
    expect(jadwalPenyusutan(a, 2099, 12).reduce((s, r) => s + r.nominal, 0)).toBeCloseTo(9_450_000, 2);
    expect(nilaiBuku(a.hargaBeli, jadwalPenyusutan(a, 2099, 12))).toBeCloseTo(1_050_000, 2);
  });
  it("data tidak lengkap atau belum mulai -> tidak disusutkan", () => {
    expect(jadwalPenyusutan({ hargaBeli: 100, nilaiResidu: null, umurEkonomisThn: 4, tahunPembelian: d(2025, 1, 1) }, 2026, 10)).toEqual([]);
    expect(jadwalPenyusutan({ hargaBeli: 100, nilaiResidu: 0, umurEkonomisThn: 4, tahunPembelian: d(2027, 1, 1) }, 2026, 10)).toEqual([]);
  });
});

describe("fingerprint & id", () => {
  const base = { tanggal: d(2026, 10, 1), nominal: 1000, keterangan: "Beli  Kabel", akun: "BCA" };
  it("deterministik & normalisasi spasi/huruf besar", () => {
    expect(computeFingerprint(base)).toBe(computeFingerprint({ ...base, keterangan: "beli kabel" }));
    expect(computeFingerprint(base)).not.toBe(computeFingerprint({ ...base, nominal: 1001 }));
  });
  it("baris identik dalam satu file mendapat fingerprint berbeda tetapi stabil", () => {
    const a = assignFingerprints([base, base, base], (x) => x);
    expect(new Set(a).size).toBe(3);
    expect(a[0]).toBe(computeFingerprint(base));
    expect(assignFingerprints([base, base, base], (x) => x)).toEqual(a);
  });
  it("deterministicId stabil & berformat UUID", () => {
    expect(deterministicId("Aset", "x")).toBe(deterministicId("Aset", "x"));
    expect(deterministicId("Aset", "x")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("tanggal", () => {
  it("DATETIME lama (WIB) -> DATE", () => {
    expect(toJakartaDate(new Date("2023-12-31T17:00:00Z")).toISOString().slice(0, 10)).toBe("2024-01-01");
    expect(toJakartaDate(new Date("2026-10-13T00:00:00Z")).toISOString().slice(0, 10)).toBe("2026-10-13");
  });
  it("monthBounds", () => expect(monthBounds(2026, 12)).toEqual({ start: "2026-12-01", end: "2027-01-01" }));
});

describe("csv & param", () => {
  it("escape, BOM, dan guard formula injection", () => {
    const csv = toCsv([["a,b", 'say "hi"', "=SUM(A1)", -5, null]]);
    expect(csv).toBe('﻿"a,b","say ""hi""",\'=SUM(A1),-5,\r\n');
  });
  it("validasi param", () => {
    expect(() => intParam("13", "month", 1, 12)).toThrow(ParamError);
    expect(() => intParam("1.5", "month", 1, 12)).toThrow(ParamError);
    expect(intParam(null, "month", 1, 12, 7)).toBe(7);
    expect(() => entityParam("zzz")).toThrow(ParamError);
    expect(entityParam(null)).toBe("all");
  });
});

describe("parser", () => {
  it("angka format Indonesia/US", () => {
    expect(parseAngka("1.000.000", "n")).toBe(1_000_000);
    expect(parseAngka("Rp 1.234,56", "n")).toBeCloseTo(1234.56);
    expect(parseAngka("1,234.56", "n")).toBeCloseTo(1234.56);
    expect(() => parseAngka("abc", "n")).toThrow();
  });
  it("pengeluaran CSV: baris valid + galat per baris, baris TOTAL diabaikan", () => {
    const csv = "Tanggal,Nama,Kategori,Sumber Akun,Mata Uang,Nominal\n05/10/2026,Kabel,,BCA,IDR,\"1.500\"\n31/02/2026,Salah,,BCA,IDR,10\nTOTAL,TOTAL,,,,1510\n";
    const h = parsePengeluaran(Buffer.from(csv));
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0].data).toMatchObject({ nama: "Kabel", nominal: 1500, mataUang: "IDR" });
    expect(h.rows[0].data.tanggal.toISOString().slice(0, 10)).toBe("2026-10-05");
    expect(h.errors).toHaveLength(1);
    expect(h.errors[0].baris).toBe(3);
  });
  it("XLSX biner dibaca (serial tanggal Excel + angka)", () => {
    const ws = XLSX.utils.aoa_to_sheet([["Tanggal", "Nama", "Nominal"], [46300, "Solder", 2500000]]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "S1");
    const h = parsePengeluaran(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer);
    expect(h.errors).toEqual([]);
    expect(h.rows[0].data).toMatchObject({ nama: "Solder", nominal: 2_500_000 });
    expect(h.rows[0].data.tanggal.toISOString().slice(0, 10)).toBe("2026-10-05");
  });
  it("pemasukan LUNAS tanpa kolom Diterima -> diterima = total", () => {
    const h = parsePemasukan(Buffer.from("Tanggal,Keterangan,Lini Bisnis,Akun Tujuan,Total,Status\n01/10/2026,Jual,[Store] X,BNI,5000,LUNAS\n"));
    expect(h.rows[0].data).toMatchObject({ total: 5000, diterima: 5000, status: "LUNAS" });
  });
});

describe("siapkanUpload (kategorisasi + duplikat + jurnal)", () => {
  const KAS: AkunRef = { id: "k", nama: "Kas Berjalan", kategoriNeraca: "ASET", saldoNormal: "DEBIT" };
  const ctx = (ada: Set<string> = new Set()): KonteksUpload => ({
    rules: [{ id: "r", keyword: "internet", type: "PENGELUARAN", targetValue: "Beban Internet & Telepon", priority: 7, logika: "TIDAK_BERPENGARUH", tujuan: KAS, terdampak: null }],
    akunByNama: new Map([[KAS.nama, KAS]]), usdRate: 16000, sekarang: d(2026, 10, 20),
    fingerprintAda: async () => ada, kodeAsetAda: async () => new Set(),
  });
  const csv = Buffer.from("Tanggal,Nama,Kategori,Sumber Akun,Mata Uang,Nominal\n05/10/2026,Bayar Internet,,BCA,IDR,1000\n06/10/2026,Beli X,Manual,BCA,USD,2\n07/10/2026,Beli Y,,BCA,IDR,0\n");
  it("mengisi kategori dari rule, konversi USD, melaporkan galat", async () => {
    const h = await siapkanUpload("PENGELUARAN", csv, ctx());
    expect(h).toMatchObject({ totalRows: 3 });
    expect(h.rows).toHaveLength(2);
    expect(h.dikategorikan).toBe(1);
    expect(h.rows[0].data.kategori).toBe("Beban Internet & Telepon");
    expect(h.rows[1].data.kategori).toBe("Manual");
    expect(h.rows[1].groups[0].lines[0].nominal).toBe(32000);
    expect(h.errors).toHaveLength(1);
  });
  it("baris yang fingerprint-nya sudah ada ditandai duplikat dan tidak disimpan", async () => {
    const pertama = await siapkanUpload("PENGELUARAN", csv, ctx());
    const fp = new Set([pertama.rows[0].data.fingerprint as string]);
    const kedua = await siapkanUpload("PENGELUARAN", csv, ctx(fp));
    expect(kedua.duplikat).toHaveLength(1);
    expect(kedua.rows).toHaveLength(1);
  });
  it("aset: kode bentrok dalam file ditolak, penyusutan dijadwalkan", async () => {
    const a = Buffer.from("Nama Aset,Kode,Harga Beli,Tahun Pembelian,Umur Ekonomis (Tahun),Nilai Residu\nA,K1,1200,01/01/2026,1,0\nB,K1,500,,,\n");
    const h = await siapkanUpload("ASET", a, ctx());
    expect(h.rows).toHaveLength(1);
    expect(h.errors[0].pesan).toMatch(/unik/);
    expect(h.rows[0].penyusutan).toHaveLength(10); // Jan..Okt 2026
    expect(h.rows[0].groups).toHaveLength(11);
  });
});

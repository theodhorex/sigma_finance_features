import { describe, expect, it } from "vitest";
import { KOLOM } from "@/lib/server/parsers";
import { MAX_FILE_BYTES } from "@/lib/server/upload";
import { UPLOAD_TYPES, buildTemplateCsv, csvCell, formatUploadMeta, validateFile } from "@/app/pencatatan/upload-helpers";

describe("validateFile", () => {
  it("menerima csv/xlsx/xls (tanpa peduli huruf besar)", () => {
    for (const name of ["a.csv", "b.XLSX", "c.xls"]) expect(validateFile({ name, size: 10 })).toBeNull();
  });
  it("menolak ekstensi lain", () => {
    expect(validateFile({ name: "a.pdf", size: 10 })).toMatch(/Format berkas/);
    expect(validateFile({ name: "csv", size: 10 })).toMatch(/Format berkas/);
  });
  it("menolak file kosong", () => {
    expect(validateFile({ name: "a.csv", size: 0 })).toMatch(/kosong/);
  });
  it("menolak file lebih dari 10 MB, menerima tepat 10 MB", () => {
    expect(validateFile({ name: "a.csv", size: MAX_FILE_BYTES + 1 })).toMatch(/terlalu besar/);
    expect(validateFile({ name: "a.csv", size: MAX_FILE_BYTES })).toBeNull();
  });
});

describe("csvCell", () => {
  it("memberi kutip bila ada koma, kutip, atau baris baru", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell("polos")).toBe("polos");
  });
  it("menetralkan awalan rumus (CSV injection)", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("@x")).toBe("'@x");
  });
});

describe("UPLOAD_TYPES & buildTemplateCsv", () => {
  it("kolom klien sama dengan KOLOM di parser server", () => {
    for (const t of UPLOAD_TYPES) expect(t.kolom).toEqual([...KOLOM[t.value]]);
  });
  it("template = satu baris header, BOM, CRLF", () => {
    const csv = buildTemplateCsv("PENGELUARAN");
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.slice(1)).toBe(KOLOM.PENGELUARAN.join(",") + "\r\n");
  });
  it("header berisi koma/kurung tetap valid", () => {
    expect(buildTemplateCsv("ASET")).toContain("Umur Ekonomis (Tahun)");
  });
});

describe("formatUploadMeta", () => {
  it("menggabungkan tipe, waktu, dan jumlah tersimpan saat gagal 0", () => {
    expect(formatUploadMeta("Pemasukan", "21 Okt 2026, 14.10", 10, 10, 0)).toBe(
      "Pemasukan · 21 Okt 2026, 14.10 · 10/10 tersimpan"
    );
  });

  it("menyertakan jumlah gagal saat gagal > 0", () => {
    expect(formatUploadMeta("Pengeluaran", "21 Okt 2026, 14.12", 10, 8, 2)).toBe(
      "Pengeluaran · 21 Okt 2026, 14.12 · 8/10 tersimpan · 2 gagal"
    );
  });
});

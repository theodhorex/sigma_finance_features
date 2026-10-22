import { describe, expect, it } from "vitest";
import {
  buildLiabilitasExportUrl,
  buildLiabilitasFilterUrl,
  buildLiabilitasPageUrl,
  buildLiabilitasSuggestParams,
  type LiabilitasFilterState,
} from "@/app/liabilitas/lib/filterUrl";

const BASE: LiabilitasFilterState = {
  mode: "OUTSTANDING",
  month: 10,
  year: 2026,
  q: "",
  kategori: "",
  status: "",
};

function keys(url: string): string[] {
  return [...new URLSearchParams(url.split("?")[1] ?? "").keys()];
}

describe("buildLiabilitasFilterUrl", () => {
  it("hanya memuat bulan dan tahun pada keadaan awal (mode bawaan tidak ditulis)", () => {
    expect(buildLiabilitasFilterUrl("/liabilitas", BASE)).toBe("/liabilitas?month=10&year=2026");
  });

  it("memakai nama parameter alamat yang identik dengan sebelumnya", () => {
    const url = buildLiabilitasFilterUrl("/liabilitas", {
      mode: "ORIGINATION",
      month: 3,
      year: 2025,
      q: "  bank  ",
      kategori: "Hutang Bank",
      status: "SEBAGIAN",
    });
    expect(keys(url)).toEqual(["mode", "month", "year", "kategori", "status", "q"]);
    expect(new URLSearchParams(url.split("?")[1]).get("q")).toBe("bank");
    expect(url.startsWith("/liabilitas?")).toBe(true);
  });

  it("mengabaikan kategori pada halaman kategori terkunci dan tidak memuat page", () => {
    const url = buildLiabilitasFilterUrl(
      "/liabilitas/hutang-bank",
      { ...BASE, kategori: "Hutang Bank", status: "LUNAS" },
      "Hutang Bank"
    );
    expect(url).toBe("/liabilitas/hutang-bank?month=10&year=2026&status=LUNAS");
    expect(keys(url)).not.toContain("page");
  });
});

describe("buildLiabilitasPageUrl", () => {
  it("memuat seluruh filter aktif dengan parameter page di akhir", () => {
    const url = buildLiabilitasPageUrl(
      "/liabilitas",
      { mode: "ORIGINATION", month: 10, year: 2026, kategori: "Hutang Usaha", status: "BELUM_LUNAS", q: "pcb" },
      3
    );
    expect(keys(url)).toEqual(["mode", "month", "year", "kategori", "status", "q", "page"]);
    expect(url).toBe(
      "/liabilitas?mode=ORIGINATION&month=10&year=2026&kategori=Hutang+Usaha&status=BELUM_LUNAS&q=pcb&page=3"
    );
  });

  it("tidak menulis mode bawaan dan melewati nilai kosong", () => {
    expect(buildLiabilitasPageUrl("/liabilitas", { mode: "OUTSTANDING", month: 1, year: 2026 }, 2)).toBe(
      "/liabilitas?month=1&year=2026&page=2"
    );
    expect(buildLiabilitasPageUrl("/liabilitas/hutang-pajak", {}, 5)).toBe("/liabilitas/hutang-pajak?page=5");
  });
});

describe("buildLiabilitasExportUrl", () => {
  it("selalu memuat mode, bulan, tahun dan filter aktif ke /api/liabilitas/export", () => {
    expect(buildLiabilitasExportUrl(BASE)).toBe("/api/liabilitas/export?mode=OUTSTANDING&month=10&year=2026");
    const url = buildLiabilitasExportUrl({ ...BASE, status: "LUNAS", q: " x ", kategori: "Hutang Bank" });
    expect(keys(url)).toEqual(["mode", "month", "year", "kategori", "status", "q"]);
    expect(url).toContain("q=x");
  });

  it("memakai kategori terkunci bila ada", () => {
    const url = buildLiabilitasExportUrl({ ...BASE, kategori: "" }, "Hutang Pajak");
    expect(url).toBe("/api/liabilitas/export?mode=OUTSTANDING&month=10&year=2026&kategori=Hutang+Pajak");
  });
});

describe("buildLiabilitasSuggestParams", () => {
  it("memuat parameter saran sama seperti sebelumnya (tanpa q yang ditambah pencarian)", () => {
    expect(buildLiabilitasSuggestParams(BASE)).toEqual({
      mode: "OUTSTANDING",
      month: "10",
      year: "2026",
      kategori: undefined,
      status: undefined,
    });
    expect(buildLiabilitasSuggestParams({ ...BASE, status: "LUNAS", kategori: "Hutang Bank" }, "Hutang Pajak")).toEqual({
      mode: "OUTSTANDING",
      month: "10",
      year: "2026",
      kategori: "Hutang Pajak",
      status: "LUNAS",
    });
  });
});

import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DataTableWrap } from "@/app/components/ui/DataTableWrap";

describe("DataTableWrap", () => {
  it("merender pembungkus tabel data dengan region aksesibel dan tabel standar", () => {
    const markup = renderToStaticMarkup(
      createElement(
        DataTableWrap,
        { accessibleLabel: "Daftar Pemasukan" },
        createElement(
          "tbody",
          null,
          createElement("tr", null, createElement("td", null, "Data 1"))
        )
      )
    );
    expect(markup).toContain('role="region"');
    expect(markup).toContain('tabindex="0"');
    expect(markup).toContain('aria-label="Daftar Pemasukan"');
    expect(markup).toContain("table-wrap");
    expect(markup).toContain("tbl tbl-fit");
    expect(markup).toContain("Data 1");
    expect(markup).toContain("scroll-hint");
    expect(markup).not.toContain("rounded-full");
  });

  it("merender petunjuk geser khusus jika diberikan", () => {
    const markup = renderToStaticMarkup(
      createElement(
        DataTableWrap,
        {
          accessibleLabel: "Tabel Khusus",
          scrollHintText: "Gulir layar untuk melihat rincian",
        },
        createElement("tbody", null, createElement("tr", null, createElement("td", null, "A")))
      )
    );
    expect(markup).toContain("Gulir layar untuk melihat rincian");
  });

  it("tidak merender petunjuk geser jika scrollHintText kosong string", () => {
    const markup = renderToStaticMarkup(
      createElement(
        DataTableWrap,
        {
          accessibleLabel: "Tabel Tanpa Hint",
          scrollHintText: "",
        },
        createElement("tbody", null, createElement("tr", null, createElement("td", null, "A")))
      )
    );
    expect(markup).not.toContain("scroll-hint");
  });

  it("merender status memuat (isLoading) dengan aria-busy", () => {
    const markup = renderToStaticMarkup(
      createElement(DataTableWrap, {
        accessibleLabel: "Tabel Memuat",
        isLoading: true,
      }, createElement("tbody", null))
    );
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain("skeleton");
    expect(markup).not.toContain("table-wrap");
  });

  it("merender komponen pemuatan khusus jika disediakan", () => {
    const markup = renderToStaticMarkup(
      createElement(DataTableWrap, {
        accessibleLabel: "Tabel Memuat",
        isLoading: true,
        loadingComponent: createElement("div", { id: "loading-kustom" }, "Sedang memuat data..."),
      }, createElement("tbody", null))
    );
    expect(markup).toContain('id="loading-kustom"');
    expect(markup).toContain("Sedang memuat data...");
  });

  it("merender status kosong bawaan saat isEmpty bernilai true", () => {
    const markup = renderToStaticMarkup(
      createElement(DataTableWrap, {
        accessibleLabel: "Tabel Kosong",
        isEmpty: true,
      }, createElement("tbody", null))
    );
    expect(markup).toContain('role="status"');
    expect(markup).toContain("Tidak ada data untuk ditampilkan.");
    expect(markup).not.toContain("table-wrap");
  });

  it("merender emptyComponent khusus saat isEmpty bernilai true", () => {
    const markup = renderToStaticMarkup(
      createElement(DataTableWrap, {
        accessibleLabel: "Tabel Kosong Kustom",
        isEmpty: true,
        emptyComponent: createElement("div", { id: "empty-kustom" }, "Pencarian tidak membuahkan hasil"),
      }, createElement("tbody", null))
    );
    expect(markup).toContain('id="empty-kustom"');
    expect(markup).toContain("Pencarian tidak membuahkan hasil");
  });

  it("tidak membungkus ganda jika children sudah merupakan elemen table", () => {
    const markup = renderToStaticMarkup(
      createElement(
        DataTableWrap,
        { accessibleLabel: "Tabel Langsung" },
        createElement(
          "table",
          { className: "tbl tbl-fit border" },
          createElement("tbody", null, createElement("tr", null, createElement("td", null, "Sel")))
        )
      )
    );
    // Hanya ada 1 tag <table
    const tableMatches = markup.match(/<table/g);
    expect(tableMatches).toHaveLength(1);
  });
});

import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Pagination, calculatePaginationWindow } from "@/app/components/ui/Pagination";

describe("calculatePaginationWindow", () => {
  it("mengembalikan array kosong jika totalPages <= 1", () => {
    expect(calculatePaginationWindow(1, 1)).toEqual([]);
    expect(calculatePaginationWindow(1, 0)).toEqual([]);
  });

  it("menghitung jendela 5 halaman di awal", () => {
    expect(calculatePaginationWindow(1, 10)).toEqual([1, 2, 3, 4, 5]);
    expect(calculatePaginationWindow(2, 10)).toEqual([1, 2, 3, 4, 5]);
  });

  it("menghitung jendela 5 halaman di tengah", () => {
    expect(calculatePaginationWindow(5, 10)).toEqual([3, 4, 5, 6, 7]);
  });

  it("menghitung jendela 5 halaman di akhir", () => {
    expect(calculatePaginationWindow(10, 10)).toEqual([6, 7, 8, 9, 10]);
  });
});

describe("Pagination Component", () => {
  const defaultProps = {
    currentPage: 2,
    totalPages: 5,
    totalItems: 50,
    createPageUrl: (p: number) => `/items?page=${p}`,
  };

  it("mengembalikan null jika totalPages <= 1", () => {
    const html = renderToStaticMarkup(
      React.createElement(Pagination, {
        currentPage: 1,
        totalPages: 1,
        totalItems: 5,
        createPageUrl: (p: number) => `?p=${p}`,
      })
    );
    expect(html).toBe("");
  });

  it("menghasilkan elemen nav semantik dengan aria-label baku berbahasa Indonesia", () => {
    const html = renderToStaticMarkup(React.createElement(Pagination, defaultProps));
    expect(html).toContain("<nav");
    expect(html).toContain('aria-label="Paginasi tabel"');
    expect(html).toContain("Halaman 2 dari 5");
    expect(html).toContain("50 transaksi");
  });

  it("mendukung penimpaan label dan aria-label melalui props", () => {
    const html = renderToStaticMarkup(
      React.createElement(Pagination, {
        ...defaultProps,
        accessibleLabel: "Navigasi data kewajiban",
        itemLabel: "kewajiban",
        previousLabel: "Sebelum",
        nextLabel: "Berikut",
      })
    );
    expect(html).toContain('aria-label="Navigasi data kewajiban"');
    expect(html).toContain("50 kewajiban");
    expect(html).toContain("Sebelum");
    expect(html).toContain("Berikut");
  });

  it("menampilkan status disabled pada tombol sebelumnya ketika di halaman pertama", () => {
    const html = renderToStaticMarkup(
      React.createElement(Pagination, {
        ...defaultProps,
        currentPage: 1,
      })
    );
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain("cursor-not-allowed");
  });

  it("menandai halaman aktif dengan aria-current='page'", () => {
    const html = renderToStaticMarkup(React.createElement(Pagination, defaultProps));
    expect(html).toContain('aria-current="page"');
    expect(html).toContain(">2</span>");
  });

  it("tidak mengandung bentuk pill (rounded-full)", () => {
    const html = renderToStaticMarkup(React.createElement(Pagination, defaultProps));
    expect(html).not.toContain("rounded-full");
  });
});

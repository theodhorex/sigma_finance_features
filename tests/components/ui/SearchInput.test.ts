import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SearchInput } from "@/app/components/ui/SearchInput";

describe("SearchInput Component", () => {
  it("merender elemen input pencarian dengan label aksesibilitas baku", () => {
    const onSearchChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(SearchInput, {
        accessibleLabel: "Cari transaksi",
        onSearchChange,
      })
    );

    expect(html).toContain('type="search"');
    expect(html).toContain('aria-label="Cari transaksi"');
    expect(html).toContain('placeholder="Cari..."');
    expect(html).toContain("Cari transaksi"); // Screen reader label text
  });

  it("merender nilai default dan menampilkan tombol hapus saat ada teks", () => {
    const onSearchChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(SearchInput, {
        defaultValue: "pembayaran",
        placeholder: "Cari data...",
        accessibleLabel: "Pencarian umum",
        clearButtonLabel: "Bersihkan pencarian",
        onSearchChange,
      })
    );

    expect(html).toContain('value="pembayaran"');
    expect(html).toContain('placeholder="Cari data..."');
    expect(html).toContain('aria-label="Bersihkan pencarian"');
  });

  it("tidak menampilkan tombol hapus jika input kosong secara default", () => {
    const onSearchChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(SearchInput, {
        accessibleLabel: "Cari transaksi",
        onSearchChange,
      })
    );

    expect(html).not.toContain("Hapus pencarian");
  });

  it("tidak mengandung kelas bentuk pill (rounded-full)", () => {
    const onSearchChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(SearchInput, {
        defaultValue: "katakunci",
        accessibleLabel: "Cari transaksi",
        onSearchChange,
      })
    );

    expect(html).not.toContain("rounded-full");
  });
});

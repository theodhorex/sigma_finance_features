import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
  useTransition: () => [false, (fn: () => void) => fn()],
}));

import ListFilterBar from "@/app/components/list/ListFilterBar";

describe("ListFilterBar", () => {
  it("renders filter controls, labels, and total found", () => {
    const element = React.createElement(ListFilterBar, {
      basePath: "/pemasukan",
      ariaLabel: "Filter Pemasukan",
      month: 10,
      year: 2026,
      filters: [
        {
          key: "liniBisnis",
          label: "Filter Lini Bisnis",
          value: "[Robotics] Online",
          options: ["[Robotics] Online", "[Store] Shopee"],
          placeholder: "Semua Lini Bisnis",
        },
        {
          key: "akunTujuan",
          label: "Filter Akun Tujuan",
          value: "",
          options: ["Mandiri", "BNI"],
          placeholder: "Semua Akun Tujuan",
        },
      ],
      search: {
        id: "search-keterangan",
        label: "Cari transaksi keterangan",
        placeholder: "Cari keterangan...",
        value: "Ichibot",
      },
      totalFound: 8,
      itemLabel: "transaksi",
    });

    const html = renderToStaticMarkup(element);
    expect(html).toContain('aria-label="Filter Pemasukan"');
    expect(html).toContain("Filter Lini Bisnis");
    expect(html).toContain("Semua Lini Bisnis");
    expect(html).toContain("[Robotics] Online");
    expect(html).toContain("Filter Akun Tujuan");
    expect(html).toContain("Semua Akun Tujuan");
    expect(html).toContain("Cari transaksi keterangan");
    expect(html).toContain("8 transaksi ditemukan");
    expect(html).toContain("Atur Ulang");
  });

  it("renders export button when exportUrl is supplied", () => {
    const element = React.createElement(ListFilterBar, {
      basePath: "/pindah-akun",
      ariaLabel: "Filter Pindah Akun",
      month: 10,
      year: 2026,
      filters: [],
      exportUrl: "/api/pindah-akun/export?month=10&year=2026",
      exportAccessibleLabel: "Unduh data mutasi pindah akun ke CSV",
      exportLabel: "Ekspor CSV",
      totalFound: 0,
    });

    const html = renderToStaticMarkup(element);
    expect(html).toContain('aria-label="Filter Pindah Akun"');
    expect(html).toContain('href="/api/pindah-akun/export?month=10&amp;year=2026"');
    expect(html).toContain("Ekspor CSV");
    expect(html).toContain("0 transaksi ditemukan");
  });
});

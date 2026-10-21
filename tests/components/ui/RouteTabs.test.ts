import { describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children?: React.ReactNode }) => React.createElement("a", { href, ...rest }, children),
}));

import { RouteTabs, isRouteTabActive } from "@/app/components/ui/RouteTabs";

const items = [
  { href: "/aset", label: "Ringkasan" },
  { href: "/aset/kas-berjalan", label: "Kas Berjalan" },
  { href: "/aset/aset-tetap", label: "Aset Tetap", matchPrefixes: ["/aset/akumulasi-penyusutan"] },
];

describe("isRouteTabActive", () => {
  it("aktif hanya pada alamat yang sama persis atau awalan yang didaftarkan", () => {
    expect(isRouteTabActive(items[0], "/aset")).toBe(true);
    expect(isRouteTabActive(items[0], "/aset/kas-berjalan")).toBe(false);
    expect(isRouteTabActive(items[1], "/aset/kas-berjalan/")).toBe(true);
    expect(isRouteTabActive(items[2], "/aset/akumulasi-penyusutan")).toBe(true);
    expect(isRouteTabActive(items[2], "/aset/akumulasi-penyusutanx")).toBe(false);
  });
  it("mengabaikan string kueri", () => {
    expect(isRouteTabActive(items[1], "/aset/kas-berjalan?month=10")).toBe(true);
  });
});

describe("RouteTabs", () => {
  const html = renderToStaticMarkup(React.createElement(RouteTabs, { accessibleLabel: "Bagian Aset", items, currentPath: "/aset/kas-berjalan" }));
  it("memakai navigasi berlabel dan menandai satu tab aktif", () => {
    expect(html).toContain('aria-label="Bagian Aset"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*>Kas Berjalan|href="\/aset\/kas-berjalan"[^>]*aria-current="page"/);
  });
  it("memakai bentuk kotak bersudut, bukan pill", () => {
    expect(html).not.toContain("rounded-full");
    expect(html).toContain("seg-item");
  });
});

import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { EmptyState } from "@/app/components/ui/EmptyState";

describe("EmptyState", () => {
  it("merender judul, deskripsi, dan role status", () => {
    const element = React.createElement(EmptyState, {
      title: "Tidak ada data",
      description: "Data transaksi belum tersedia untuk periode ini.",
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain('role="status"');
    expect(html).toContain("Tidak ada data");
    expect(html).toContain("Data transaksi belum tersedia untuk periode ini.");
    expect(html).toContain("<svg");
    expect(html).not.toContain("rounded-full");
  });

  it("merender ikon kustom bila disediakan", () => {
    const customIcon = React.createElement(
      "span",
      { "data-testid": "custom-empty-icon" },
      "icon"
    );
    const element = React.createElement(EmptyState, {
      title: "Data Kosong",
      icon: customIcon,
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain('data-testid="custom-empty-icon"');
  });

  it("merender tombol aksi saat actionButton diberikan", () => {
    const element = React.createElement(EmptyState, {
      title: "Pencarian tidak ditemukan",
      actionButton: {
        label: "Atur Ulang Filter",
        onClick: () => {},
      },
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("Atur Ulang Filter");
    expect(html).toContain("<button");
    expect(html).toContain('type="button"');
    expect(html).toContain("btn");
    expect(html).not.toContain("rounded-full");
  });
});

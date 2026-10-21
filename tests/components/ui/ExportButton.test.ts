import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ExportButton } from "@/app/components/ui/ExportButton";

describe("ExportButton", () => {
  it("merender tautan unduhan dengan atribut aksesibilitas dan teks bawaan", () => {
    const element = React.createElement(ExportButton, {
      downloadUrl: "/api/export/csv",
      accessibleLabel: "Unduh laporan keuangan format CSV",
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain('href="/api/export/csv"');
    expect(html).toContain('aria-label="Unduh laporan keuangan format CSV"');
    expect(html).toContain("Ekspor CSV");
    expect(html).toContain("download");
    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("rounded-full");
  });

  it("merender label kustom dan atribut nama berkas unduhan jika disediakan", () => {
    const element = React.createElement(ExportButton, {
      downloadUrl: "/api/export/neraca.xlsx",
      accessibleLabel: "Unduh berkas neraca Excel",
      buttonLabel: "Unduh Neraca",
      fileName: "neraca-2026.xlsx",
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain('href="/api/export/neraca.xlsx"');
    expect(html).toContain('download="neraca-2026.xlsx"');
    expect(html).toContain("Unduh Neraca");
  });
});

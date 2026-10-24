import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SummaryCardGrid } from "@/app/components/ui/SummaryCardGrid";

describe("SummaryCardGrid", () => {
  it("merender section dengan aria-label yang sesuai", () => {
    const markup = renderToStaticMarkup(
      createElement(
        SummaryCardGrid,
        { accessibleLabel: "Ringkasan Dashboard" },
        createElement("div", null, "Kartu 1")
      )
    );
    expect(markup).toContain("<section");
    expect(markup).toContain('aria-label="Ringkasan Dashboard"');
    expect(markup).toContain("Kartu 1");
    expect(markup).toContain("grid-cols-1");
    expect(markup).toContain("xl:grid-cols-4");
    expect(markup).not.toContain("rounded-full");
  });

  it("menerapkan konfigurasi 2 kolom pada layar lebih lebar", () => {
    const markup = renderToStaticMarkup(
      createElement(
        SummaryCardGrid,
        { accessibleLabel: "Ringkasan 2 Kolom", columns: 2 },
        createElement("div", null, "Kartu 1"),
        createElement("div", null, "Kartu 2")
      )
    );
    expect(markup).toContain("sm:grid-cols-2");
    expect(markup).not.toContain("xl:grid-cols-4");
  });

  it("menerapkan konfigurasi 3 kolom pada layar lebih lebar", () => {
    const markup = renderToStaticMarkup(
      createElement(
        SummaryCardGrid,
        { accessibleLabel: "Ringkasan 3 Kolom", columns: 3 },
        createElement("div", null, "Kartu 1"),
        createElement("div", null, "Kartu 2"),
        createElement("div", null, "Kartu 3")
      )
    );
    expect(markup).toContain("lg:grid-cols-3");
    expect(markup).not.toContain("xl:grid-cols-4");
  });

  it("menggabungkan className khusus jika diberikan", () => {
    const markup = renderToStaticMarkup(
      createElement(
        SummaryCardGrid,
        { accessibleLabel: "Ringkasan", className: "mb-6 custom-grid" },
        createElement("div", null, "Kartu 1")
      )
    );
    expect(markup).toContain("custom-grid");
    expect(markup).toContain("mb-6");
  });
});

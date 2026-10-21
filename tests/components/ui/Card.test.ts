import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Card } from "@/app/components/ui/Card";

describe("Card", () => {
  it("merender konten anak dan menggunakan kelas kartu baku", () => {
    const markup = renderToStaticMarkup(
      createElement(Card, null, createElement("p", null, "Konten Kartu"))
    );
    expect(markup).toContain("Konten Kartu");
    expect(markup).toContain("card");
    expect(markup).not.toContain("rounded-full");
  });

  it("menerapkan varian subtle dengan benar", () => {
    const markup = renderToStaticMarkup(
      createElement(Card, { variant: "subtle" }, "Konten Subtle")
    );
    expect(markup).toContain("card");
    expect(markup).toContain("bg-surface-2");
  });

  it("menerapkan varian interactive dengan benar", () => {
    const markup = renderToStaticMarkup(
      createElement(Card, { variant: "interactive" }, "Konten Interaktif")
    );
    expect(markup).toContain("card");
    expect(markup).toContain("transition-colors");
  });

  it("menggabungkan className khusus dan meneruskan atribut HTML", () => {
    const markup = renderToStaticMarkup(
      createElement(
        Card,
        {
          id: "kartu-1",
          role: "region",
          "aria-label": "Kartu Uji",
          className: "p-4 tambahan-kelas",
        },
        "Teks"
      )
    );
    expect(markup).toContain('id="kartu-1"');
    expect(markup).toContain('role="region"');
    expect(markup).toContain('aria-label="Kartu Uji"');
    expect(markup).toContain("tambahan-kelas");
  });
});

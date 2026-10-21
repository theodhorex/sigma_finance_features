import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CardHeader } from "@/app/components/ui/CardHeader";

describe("CardHeader", () => {
  it("merender judul dengan h2 baku dan kelas card-head", () => {
    const markup = renderToStaticMarkup(
      createElement(CardHeader, { title: "Ringkasan Bulanan" })
    );
    expect(markup).toContain("Ringkasan Bulanan");
    expect(markup).toContain("<h2");
    expect(markup).toContain("card-title");
    expect(markup).toContain("card-head");
    expect(markup).not.toContain("rounded-full");
  });

  it("merender subtitle dan menghubungkan titleIdentifier", () => {
    const markup = renderToStaticMarkup(
      createElement(CardHeader, {
        title: "Daftar Transaksi",
        subtitle: "Periode Oktober 2026",
        titleIdentifier: "judul-transaksi",
      })
    );
    expect(markup).toContain('id="judul-transaksi"');
    expect(markup).toContain("Periode Oktober 2026");
    expect(markup).toContain("card-sub");
  });

  it("mendukung level heading yang berbeda (h3 dan h4)", () => {
    const markupH3 = renderToStaticMarkup(
      createElement(CardHeader, { title: "Sub Judul", level: 3 })
    );
    expect(markupH3).toContain("<h3");

    const markupH4 = renderToStaticMarkup(
      createElement(CardHeader, { title: "Sub-sub Judul", level: 4 })
    );
    expect(markupH4).toContain("<h4");
  });

  it("merender slot aksi di sebelah kanan", () => {
    const markup = renderToStaticMarkup(
      createElement(CardHeader, {
        title: "Laporan",
        action: createElement("button", { type: "button", className: "btn btn-ghost" }, "Ekspor"),
      })
    );
    expect(markup).toContain("Ekspor");
    expect(markup).toContain("btn-ghost");
  });

  it("menggabungkan className tambahan", () => {
    const markup = renderToStaticMarkup(
      createElement(CardHeader, {
        title: "Judul",
        className: "border-b-0 custom-header",
      })
    );
    expect(markup).toContain("card-head");
    expect(markup).toContain("custom-header");
  });
});

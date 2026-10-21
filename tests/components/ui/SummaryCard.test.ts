import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SummaryCard } from "@/app/components/ui/SummaryCard";

describe("SummaryCard", () => {
  it("merender judul, nilai terformat, dan deskripsi dengan nada netral baku", () => {
    const markup = renderToStaticMarkup(
      createElement(SummaryCard, {
        title: "Total Aset",
        formattedValue: "Rp 150.000.000",
        description: "12 aset terdaftar",
      })
    );
    expect(markup).toContain("Total Aset");
    expect(markup).toContain("Rp 150.000.000");
    expect(markup).toContain("12 aset terdaftar");
    expect(markup).toContain("tabular-nums");
    expect(markup).toContain("text-2xl");
    expect(markup).not.toContain("rounded-full");
  });

  it("menerapkan nada warna semantik positive (hijau/ok)", () => {
    const markup = renderToStaticMarkup(
      createElement(SummaryCard, {
        title: "Total Pemasukan",
        formattedValue: "Rp 50.000.000",
        description: "15 transaksi",
        tone: "positive",
      })
    );
    expect(markup).toContain("text-ok");
    expect(markup).toContain("border-ok");
    expect(markup).not.toContain("rounded-full");
  });

  it("menerapkan nada warna semantik danger (merah/bad)", () => {
    const markup = renderToStaticMarkup(
      createElement(SummaryCard, {
        title: "Total Pengeluaran",
        formattedValue: "Rp 20.000.000",
        description: "8 transaksi",
        tone: "danger",
      })
    );
    expect(markup).toContain("text-bad");
    expect(markup).toContain("border-bad");
  });

  it("menerapkan nada warna semantik warning, information, dan violet", () => {
    const markupWarn = renderToStaticMarkup(
      createElement(SummaryCard, {
        title: "Kewajiban",
        formattedValue: "Rp 5.000.000",
        description: "Segera jatuh tempo",
        tone: "warning",
      })
    );
    expect(markupWarn).toContain("text-warn");

    const markupInfo = renderToStaticMarkup(
      createElement(SummaryCard, {
        title: "Surplus",
        formattedValue: "Rp 30.000.000",
        description: "Net kas berjalan",
        tone: "information",
      })
    );
    expect(markupInfo).toContain("text-info");

    const markupViolet = renderToStaticMarkup(
      createElement(SummaryCard, {
        title: "Nilai Buku",
        formattedValue: "Rp 120.000.000",
        description: "Akumulasi aktiva",
        tone: "violet",
      })
    );
    expect(markupViolet).toContain("text-violet");
  });

  it("merender ikon dalam chip bersudut tanpa bentuk rounded-full", () => {
    const markup = renderToStaticMarkup(
      createElement(SummaryCard, {
        title: "Dengan Ikon",
        formattedValue: "100",
        description: "Deskripsi",
        icon: createElement("svg", null, createElement("path")),
      })
    );
    expect(markup).toContain("<svg");
    expect(markup).not.toContain("rounded-full");
  });

  it("merender tautan aksi jika disediakan", () => {
    const markup = renderToStaticMarkup(
      createElement(SummaryCard, {
        title: "Total Pemasukan",
        formattedValue: "Rp 50.000.000",
        description: "15 transaksi",
        actionLink: {
          label: "Lihat rincian",
          href: "/pemasukan",
        },
      })
    );
    expect(markup).toContain('href="/pemasukan"');
    expect(markup).toContain("Lihat rincian");
  });
});

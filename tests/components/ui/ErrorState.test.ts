import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ErrorState } from "@/app/components/ui/ErrorState";

describe("ErrorState", () => {
  it("merender judul, pesan galat, dan role alert", () => {
    const element = React.createElement(ErrorState, {
      title: "Gagal Memuat Data",
      message: "Terjadi kesalahan koneksi server saat mengambil data.",
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain('role="alert"');
    expect(html).toContain("Gagal Memuat Data");
    expect(html).toContain("Terjadi kesalahan koneksi server saat mengambil data.");
    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("rounded-full");
  });

  it("merender tombol coba lagi ketika onRetry diberikan", () => {
    const element = React.createElement(ErrorState, {
      title: "Gagal Memuat Halaman",
      message: "Silakan coba kembali.",
      onRetry: () => {},
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("<button");
    expect(html).toContain('type="button"');
    expect(html).toContain("Coba Lagi");
    expect(html).toContain("btn-primary");
    expect(html).not.toContain("rounded-full");
  });

  it("merender tautan kembali ketika backLink diberikan", () => {
    const element = React.createElement(ErrorState, {
      title: "Halaman Tidak Ditemukan",
      message: "Rute yang diminta tidak tersedia.",
      backLink: {
        label: "Kembali ke Beranda",
        href: "/",
      },
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("<a");
    expect(html).toContain('href="/"');
    expect(html).toContain("Kembali ke Beranda");
    expect(html).toContain("btn-ghost");
  });
});

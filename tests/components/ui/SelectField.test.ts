import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SelectField } from "@/app/components/ui/SelectField";

describe("SelectField Component", () => {
  const sampleOptions = [
    { value: "opt1", label: "Opsi Pertama" },
    { value: "opt2", label: "Opsi Kedua" },
  ];

  it("merender elemen select dengan label aksesibilitas baku dan daftar opsi", () => {
    const html = renderToStaticMarkup(
      React.createElement(SelectField, {
        accessibleLabel: "Filter Kategori",
        options: sampleOptions,
      })
    );

    expect(html).toContain("<select");
    expect(html).toContain('aria-label="Filter Kategori"');
    expect(html).toContain("Filter Kategori"); // Label teks untuk pembaca layar
    expect(html).toContain('value="opt1"');
    expect(html).toContain("Opsi Pertama");
    expect(html).toContain('value="opt2"');
    expect(html).toContain("Opsi Kedua");
  });

  it("merender opsi kosong ketika emptyOptionLabel diberikan", () => {
    const html = renderToStaticMarkup(
      React.createElement(SelectField, {
        accessibleLabel: "Pilih Akun",
        options: sampleOptions,
        emptyOptionLabel: "Semua Akun",
      })
    );

    expect(html).toMatch(/<option value=""[^>]*>Semua Akun<\/option>/);
  });

  it("tidak merender opsi kosong jika emptyOptionLabel tidak disediakan", () => {
    const html = renderToStaticMarkup(
      React.createElement(SelectField, {
        accessibleLabel: "Pilih Status",
        options: sampleOptions,
      })
    );

    expect(html).not.toContain('<option value="">');
  });

  it("menangani status nonaktif (disabled)", () => {
    const html = renderToStaticMarkup(
      React.createElement(SelectField, {
        accessibleLabel: "Pilih Status",
        options: sampleOptions,
        disabled: true,
      })
    );

    expect(html).toContain("disabled");
  });

  it("tidak mengandung kelas bentuk pill (rounded-full)", () => {
    const html = renderToStaticMarkup(
      React.createElement(SelectField, {
        accessibleLabel: "Filter",
        options: sampleOptions,
      })
    );

    expect(html).not.toContain("rounded-full");
  });
});

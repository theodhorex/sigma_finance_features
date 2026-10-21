import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MonthYearPicker, INDONESIAN_MONTH_NAMES } from "@/app/components/ui/MonthYearPicker";

describe("MonthYearPicker Component", () => {
  it("memiliki daftar 12 nama bulan bahasa Indonesia baku tanpa singkatan", () => {
    expect(INDONESIAN_MONTH_NAMES).toHaveLength(12);
    expect(INDONESIAN_MONTH_NAMES[0]).toBe("Januari");
    expect(INDONESIAN_MONTH_NAMES[11]).toBe("Desember");
  });

  it("merender dropdown bulan dan tahun dengan label aksesibilitas baku", () => {
    const onPeriodChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(MonthYearPicker, {
        selectedMonth: 10,
        selectedYear: 2026,
        onPeriodChange,
      })
    );

    expect(html).toContain('aria-label="Pilih Bulan"');
    expect(html).toContain('aria-label="Pilih Tahun"');
    expect(html).toContain("Pilih Bulan"); // Screen reader label
    expect(html).toContain("Pilih Tahun"); // Screen reader label
    expect(html).toContain("Oktober");
    expect(html).toContain("2026");
  });

  it("mendukung penimpaan label aksesibilitas dan opsi bulan kustom", () => {
    const onPeriodChange = vi.fn();
    const customMonths = [
      "Bulan 1", "Bulan 2", "Bulan 3", "Bulan 4",
      "Bulan 5", "Bulan 6", "Bulan 7", "Bulan 8",
      "Bulan 9", "Bulan 10", "Bulan 11", "Bulan 12"
    ];
    const html = renderToStaticMarkup(
      React.createElement(MonthYearPicker, {
        selectedMonth: 5,
        selectedYear: 2025,
        monthOptions: customMonths,
        yearRange: [2024, 2025, 2026],
        monthAccessibleLabel: "Filter Bulan Laporan",
        yearAccessibleLabel: "Filter Tahun Laporan",
        onPeriodChange,
      })
    );

    expect(html).toContain('aria-label="Filter Bulan Laporan"');
    expect(html).toContain('aria-label="Filter Tahun Laporan"');
    expect(html).toContain("Bulan 5");
    expect(html).toContain("2025");
  });

  it("tidak mengandung kelas bentuk pill (rounded-full)", () => {
    const onPeriodChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(MonthYearPicker, {
        selectedMonth: 1,
        selectedYear: 2026,
        onPeriodChange,
      })
    );

    expect(html).not.toContain("rounded-full");
  });
});

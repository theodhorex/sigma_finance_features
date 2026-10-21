import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SegmentedControl } from "@/app/components/ui/SegmentedControl";

describe("SegmentedControl Component", () => {
  const items = [
    { value: "semua", label: "Semua Data", countBadge: 42 },
    { value: "aktif", label: "Sedang Berjalan", countBadge: 10 },
    { value: "selesai", label: "Telah Selesai" },
  ];

  it("merender kontainer grup segmen dengan peran aksesibilitas dan kelas seg", () => {
    const onSelectionChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(SegmentedControl, {
        accessibleLabel: "Filter Status Data",
        items,
        selectedItem: "semua",
        onSelectionChange,
      })
    );

    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Filter Status Data"');
    expect(html).toContain("seg");
  });

  it("menandai item terpilih dengan aria-pressed='true' dan lainnya 'false'", () => {
    const onSelectionChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(SegmentedControl, {
        accessibleLabel: "Filter Status Data",
        items,
        selectedItem: "aktif",
        onSelectionChange,
      })
    );

    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Semua Data");
    expect(html).toContain("Sedang Berjalan");
    expect(html).toContain("Telah Selesai");
  });

  it("merender lencana angka (countBadge) dengan format angka terstandarisasi jika ada", () => {
    const onSelectionChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(SegmentedControl, {
        accessibleLabel: "Filter Status Data",
        items,
        selectedItem: "semua",
        onSelectionChange,
      })
    );

    expect(html).toContain("42");
    expect(html).toContain("10");
  });

  it("tidak mengandung kelas bentuk pill (rounded-full)", () => {
    const onSelectionChange = vi.fn();
    const html = renderToStaticMarkup(
      React.createElement(SegmentedControl, {
        accessibleLabel: "Filter Status Data",
        items,
        selectedItem: "semua",
        onSelectionChange,
      })
    );

    expect(html).not.toContain("rounded-full");
  });
});

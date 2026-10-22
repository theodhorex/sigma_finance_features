import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import DeleteConfirmDialog from "@/app/rules-kategori/components/DeleteConfirmDialog";
import type { RuleDetail } from "@/lib/types/rules";

const mockRule: RuleDetail = {
  id: "rule-1",
  keyword: "Beli Aset",
  type: "PENGELUARAN",
  targetValue: "Pembelian Aset",
  priority: 100,
  isActive: true,
  logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
  kategoriTujuanId: "kat-1",
  kategoriTujuanTerdampakId: "kat-2",
  createdAt: "2026-10-21T10:00:00.000Z",
  updatedAt: "2026-10-21T10:00:00.000Z",
  kategoriTujuan: { id: "kat-1", nama: "Kas Berjalan", kategoriNeraca: "ASET", saldoNormal: "DEBIT" },
  kategoriTujuanTerdampak: { id: "kat-2", nama: "Aset Tetap", kategoriNeraca: "ASET", saldoNormal: "DEBIT" },
};

describe("DeleteConfirmDialog", () => {
  it("tidak merender apa pun saat isOpen bernilai false atau rule null", () => {
    const htmlClosed = renderToStaticMarkup(
      React.createElement(DeleteConfirmDialog, {
        rule: mockRule,
        isOpen: false,
        isDeleting: false,
        onConfirm: () => {},
        onCancel: () => {},
      })
    );
    expect(htmlClosed).toBe("");

    const htmlNull = renderToStaticMarkup(
      React.createElement(DeleteConfirmDialog, {
        rule: null,
        isOpen: true,
        isDeleting: false,
        onConfirm: () => {},
        onCancel: () => {},
      })
    );
    expect(htmlNull).toBe("");
  });

  it("merender modal konfirmasi dengan teks dan tombol yang sesuai", () => {
    const html = renderToStaticMarkup(
      React.createElement(DeleteConfirmDialog, {
        rule: mockRule,
        isOpen: true,
        isDeleting: false,
        onConfirm: () => {},
        onCancel: () => {},
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain("Hapus Aturan Kategorisasi");
    expect(html).toContain("Beli Aset");
    expect(html).toContain("Apakah Anda yakin ingin menghapus aturan untuk kata kunci");
    expect(html).toContain("Tindakan ini tidak dapat dibatalkan.");
    expect(html).toContain("Hapus Aturan");
    expect(html).toContain("Batal");
    expect(html).not.toContain("rounded-full");
  });

  it("menampilkan status pemrosesan saat isDeleting bernilai true", () => {
    const html = renderToStaticMarkup(
      React.createElement(DeleteConfirmDialog, {
        rule: mockRule,
        isOpen: true,
        isDeleting: true,
        onConfirm: () => {},
        onCancel: () => {},
      })
    );

    expect(html).toContain("disabled");
    expect(html).toContain("Memproses...");
  });
});

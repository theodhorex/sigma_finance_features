import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ConfirmationDialog } from "@/app/components/ui/ConfirmationDialog";

describe("ConfirmationDialog", () => {
  it("tidak merender apa pun saat isOpen bernilai false", () => {
    const element = React.createElement(ConfirmationDialog, {
      isOpen: false,
      title: "Hapus Transaksi",
      description: "Apakah Anda yakin ingin menghapus data ini?",
      confirmButtonLabel: "Hapus",
      onConfirm: () => {},
      onCancel: () => {},
    });
    const html = renderToStaticMarkup(element);

    expect(html).toBe("");
  });

  it("merender judul, deskripsi, tombol Batal dan Konfirmasi saat isOpen bernilai true", () => {
    const element = React.createElement(ConfirmationDialog, {
      isOpen: true,
      title: "Konfirmasi Hapus Data",
      description: "Data yang dihapus tidak dapat dipulihkan kembali.",
      confirmButtonLabel: "Hapus Permanen",
      cancelButtonLabel: "Batal",
      tone: "danger",
      onConfirm: () => {},
      onCancel: () => {},
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain('role="dialog"');
    expect(html).toContain("Konfirmasi Hapus Data");
    expect(html).toContain("Data yang dihapus tidak dapat dipulihkan kembali.");
    expect(html).toContain("Batal");
    expect(html).toContain("Hapus Permanen");
    expect(html).toContain("bg-bad");
    expect(html).not.toContain("rounded-full");
  });

  it("menangani status isProcessing dengan tombol nonaktif dan indikator proses", () => {
    const element = React.createElement(ConfirmationDialog, {
      isOpen: true,
      title: "Menonaktifkan Kategori",
      description: "Kategori akan dinonaktifkan.",
      confirmButtonLabel: "Nonaktifkan",
      isProcessing: true,
      tone: "warning",
      onConfirm: () => {},
      onCancel: () => {},
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("disabled");
    expect(html).toContain("animate-spin");
    expect(html).toContain("bg-warn");
    expect(html).not.toContain("rounded-full");
  });

  it("merender tone positive dengan warna yang sesuai", () => {
    const element = React.createElement(ConfirmationDialog, {
      isOpen: true,
      title: "Aktifkan Kategori",
      description: "Kategori akan diaktifkan kembali.",
      confirmButtonLabel: "Aktifkan",
      tone: "positive",
      onConfirm: () => {},
      onCancel: () => {},
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("bg-ok");
  });
});

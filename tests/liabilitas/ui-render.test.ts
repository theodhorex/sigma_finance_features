import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/liabilitas",
}));

import LiabilitasFilters from "@/app/liabilitas/components/LiabilitasFilters";
import BayarLiabilitasModal from "@/app/liabilitas/components/BayarLiabilitasModal";
import type { LiabilitasRow } from "@/lib/types/liabilitas";

const OPTIONS = { kategori: ["Hutang Bank", "Hutang Pajak"], status: [] };

const BASE_PROPS = {
  mode: "OUTSTANDING" as const,
  month: 10,
  year: 2026,
  q: "",
  kategori: "",
  status: "",
  options: OPTIONS,
  totalFound: 4,
};

const ROW: LiabilitasRow = {
  id: "l1",
  tanggal: "2026-10-01",
  nama: "PPN masa September",
  kategori: "Hutang Pajak",
  pihakPemberi: "Kantor Pajak Pratama",
  noReferensi: null,
  jatuhTempo: null,
  nominal: 3100000,
  terbayar: 0,
  sisa: 3100000,
  nominalIdr: 3100000,
  terbayarIdr: 0,
  sisaIdr: 3100000,
  bungaPersen: null,
  mataUang: "IDR",
  status: "BELUM_LUNAS",
  catatan: null,
};

describe("LiabilitasFilters (bilah ringkas)", () => {
  const markup = renderToStaticMarkup(createElement(LiabilitasFilters, BASE_PROPS));

  it("mempertahankan seluruh kontrol, label, dan teks lama", () => {
    for (const teks of [
      "Filter dan Pengaturan Liabilitas",
      "Mode Tampilan Liabilitas",
      "Kewajiban Berjalan (Outstanding)",
      "Pencatatan Baru (Origination)",
      "Pilih Bulan",
      "Pilih Tahun",
      "Filter Kategori",
      "Semua Kategori",
      "Hutang Bank",
      "Filter Status",
      "Semua Status",
      "Belum Lunas",
      "Sebagian",
      "Lunas",
      "Cari liabilitas atau kreditor",
      "Cari kewajiban / kreditor / catatan...",
      "Ekspor CSV",
      "Ekspor daftar liabilitas aktif ke CSV",
      "kewajiban ditemukan",
    ]) {
      expect(markup, teks).toContain(teks);
    }
    expect(markup).toContain('id="liabilitas-bulan"');
    expect(markup).toContain('id="liabilitas-tahun"');
    expect(markup).toContain('id="filter-kategori-liabilitas"');
    expect(markup).toContain('id="filter-status-liabilitas"');
    expect(markup).toContain('id="search-liabilitas"');
    expect(markup).toContain('href="/api/liabilitas/export?mode=OUTSTANDING&amp;month=10&amp;year=2026"');
    expect(markup).not.toContain("rounded-full");
  });

  it("menampilkan tombol Reset Filter hanya bila ada filter aktif", () => {
    expect(markup).not.toContain("Reset Filter");
    const aktif = renderToStaticMarkup(createElement(LiabilitasFilters, { ...BASE_PROPS, status: "LUNAS" }));
    expect(aktif).toContain("Reset Filter");
  });

  it("menggantikan dropdown kategori dengan penanda pada halaman kategori terkunci", () => {
    const terkunci = renderToStaticMarkup(
      createElement(LiabilitasFilters, {
        ...BASE_PROPS,
        kategori: "Hutang Bank",
        lockedKategori: "Hutang Bank",
        basePath: "/liabilitas/hutang-bank",
      })
    );
    expect(terkunci).not.toContain("filter-kategori-liabilitas");
    expect(terkunci).toContain("Kategori:");
    expect(terkunci).toContain("kategori=Hutang+Bank");
  });
});

describe("BayarLiabilitasModal (ModalDialog)", () => {
  it("tidak merender apa pun saat tertutup", () => {
    const markup = renderToStaticMarkup(
      createElement(BayarLiabilitasModal, { isOpen: false, onClose: () => {}, onSuccess: () => {}, liabilitas: ROW })
    );
    expect(markup).toBe("");
  });

  it("memakai dialog bersama dengan judul, deskripsi, dan teks yang sama", () => {
    const markup = renderToStaticMarkup(
      createElement(BayarLiabilitasModal, { isOpen: true, onClose: () => {}, onSuccess: () => {}, liabilitas: ROW })
    );
    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain('aria-labelledby="bayar-modal-title"');
    expect(markup).toContain('aria-describedby="bayar-modal-desc"');
    for (const teks of [
      "Catat Pembayaran Liabilitas",
      "Input mutasi angsuran cicilan atau pelunasan kewajiban",
      "Tutup dialog pembayaran",
      "Sisa Hutang Saat Ini:",
      "Nominal Pembayaran (",
      "50%",
      "Bayar Penuh (100%)",
      "Tanggal Pembayaran",
      "Catatan / Referensi Mutasi (Opsional)",
      "Batal",
      "Simpan Pembayaran",
      "Masukkan nominal pembayaran (IDR)...",
      "Contoh: Transfer cicilan termin ke-2 via BCA...",
    ]) {
      expect(markup, teks).toContain(teks);
    }
    expect(markup).toContain('id="bayar-nominal"');
    expect(markup).toContain('id="tanggal-bayar"');
    expect(markup).toContain('id="catatan-bayar"');
  });
});

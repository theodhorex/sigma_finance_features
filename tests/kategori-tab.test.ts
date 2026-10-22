import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mockFindMany = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    kategoriTujuan: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
  },
}));

import { NeracaKategori } from "@prisma/client";
import { susunTabPilar, ambilKategoriPilar } from "@/lib/server/kategori-tab";
import { ASET_TABS } from "@/app/aset/tabs";
import { EKUITAS_TABS, EKUITAS_LABEL_OVERRIDE } from "@/app/ekuitas/tabs";
import { LIABILITAS_TABS } from "@/app/liabilitas/tabs";

describe("susunTabPilar - tab tetap + kategori dari database", () => {
  it("menambahkan satu tab per kategori aktif di belakang tab tetap dengan urutan yang stabil", () => {
    const hasil = susunTabPilar({
      tabTetap: EKUITAS_TABS_STATIC_RINGKASAN(),
      basePath: "/ekuitas",
      kategoriAktif: [
        { nama: "Modal Pemilik", slug: "modal-pemilik" },
        { nama: "Laba Ditahan", slug: "laba-ditahan" },
        { nama: "Kas jalan jalan", slug: "kas-jalan-jalan" },
      ],
    });
    expect(hasil.slice(0, 1)).toEqual([{ href: "/ekuitas", label: "Ringkasan" }]);
    expect(hasil.slice(1)).toEqual([
      { href: "/ekuitas/modal-pemilik", label: "Modal Pemilik" },
      { href: "/ekuitas/laba-ditahan", label: "Laba Ditahan" },
      { href: "/ekuitas/kas-jalan-jalan", label: "Kas jalan jalan" },
    ]);
  });

  it("melewatkan kategori yang slugnya sudah tercakup tab tetap (kas-berjalan, aset-tetap, akumulasi-penyusutan)", () => {
    const hasil = susunTabPilar({
      tabTetap: ASET_TABS,
      basePath: "/aset",
      kategoriAktif: [
        { nama: "Kas Berjalan", slug: "kas-berjalan" },
        { nama: "Aset Tetap", slug: "aset-tetap" },
        { nama: "Akumulasi Penyusutan Aset Tetap", slug: "akumulasi-penyusutan" },
        { nama: "Kas jalan jalan", slug: "kas-jalan-jalan" },
        { nama: "okeoekoek123", slug: "okeoekoek123" },
      ],
    });
    const slugs = hasil.map((t) => t.href);
    expect(slugs).toEqual([
      "/aset",
      "/aset/kas-berjalan",
      "/aset/inventaris",
      "/aset/aset-tetap",
      "/aset/akumulasi-penyusutan",
      "/aset/kas-jalan-jalan",
      "/aset/okeoekoek123",
    ]);
  });

  it("melewatkan kategori yang slugnya bentrok dengan ringkasan pada liabilitas", () => {
    const hasil = susunTabPilar({
      tabTetap: LIABILITAS_TABS,
      basePath: "/liabilitas",
      kategoriAktif: [
        { nama: "Ringkasan", slug: "ringkasan" },
        { nama: "Daftar Hutang", slug: "daftar-hutang" },
      ],
    });
    expect(hasil.map((t) => t.href)).toEqual([
      "/liabilitas",
      "/liabilitas/ringkasan",
      "/liabilitas/daftar-hutang",
    ]);
  });

  it("melewatkan slug dobel dan slug kosong tanpa mengubah urutan kategori pertama", () => {
    const hasil = susunTabPilar({
      tabTetap: EKUITAS_TABS_STATIC_RINGKASAN(),
      basePath: "/ekuitas",
      kategoriAktif: [
        { nama: "Kas Berjalan", slug: "kas-berjalan" },
        { nama: "Kas Berjalan ", slug: "kas-berjalan" },
        { nama: "---", slug: "" },
        { nama: "Laba Ditahan", slug: "laba-ditahan" },
      ],
    });
    expect(hasil.map((t) => t.href)).toEqual([
      "/ekuitas",
      "/ekuitas/kas-berjalan",
      "/ekuitas/laba-ditahan",
    ]);
  });

  it("menghormati label override dari pemanggil", () => {
    const hasil = susunTabPilar({
      tabTetap: EKUITAS_TABS_STATIC_RINGKASAN(),
      basePath: "/ekuitas",
      kategoriAktif: [{ nama: "Laba (Rugi) Berjalan diadjust", slug: "laba-berjalan" }],
      labelOverride: EKUITAS_LABEL_OVERRIDE,
    });
    expect(hasil).toEqual([
      { href: "/ekuitas", label: "Ringkasan" },
      { href: "/ekuitas/laba-berjalan", label: "Laba Berjalan" },
    ]);
  });
});

describe("ambilKategoriPilar", () => {
  it("membaca hanya kategori aktif sesuai pilar, diurutkan urutan lalu nama", async () => {
    mockFindMany.mockResolvedValueOnce([
      { nama: "Kas jalan jalan" },
      { nama: "Kas Berjalan" },
    ]);

    const hasil = await ambilKategoriPilar(NeracaKategori.ASET);

    expect(mockFindMany).toHaveBeenCalledWith({
      where: { isActive: true, kategoriNeraca: "ASET" },
      orderBy: [{ urutan: "asc" }, { nama: "asc" }],
      select: { nama: true },
    });
    expect(hasil).toEqual([
      { nama: "Kas jalan jalan", slug: "kas-jalan-jalan" },
      { nama: "Kas Berjalan", slug: "kas-berjalan" },
    ]);
  });

  it("melewatkan slug kosong dan menerapkan override slug laba berjalan pada ekuitas", async () => {
    mockFindMany.mockResolvedValueOnce([
      { nama: "Laba (Rugi) Berjalan diadjust" },
      { nama: "???" },
    ]);

    const hasil = await ambilKategoriPilar(NeracaKategori.EKUITAS);

    expect(hasil).toEqual([
      { nama: "Laba (Rugi) Berjalan diadjust", slug: "laba-berjalan" },
    ]);
  });
});

/** Tab ekuitas statis untuk pengujian: hanya Ringkasan yang tetap, kategori lain dari database. */
function EKUITAS_TABS_STATIC_RINGKASAN() {
  return EKUITAS_TABS.slice(0, 1);
}

import { describe, it, expect } from "vitest";
import { hitungDepresiasiAset, calcNilaiBuku } from "@/lib/depresiasi";

describe("hitungDepresiasiAset", () => {
  const tglBeli2020 = new Date("2020-01-01");
  const target2022 = new Date("2022-01-01"); // 25 bulan konvensi (termasuk bulan beli)

  it("mengembalikan status BELUM_LENGKAP jika parameter wajib kosong", () => {
    const res = hitungDepresiasiAset(10_000_000, null, null, null);
    expect(res.status).toBe("BELUM_LENGKAP");
    expect(res.nilaiBuku).toBe(10_000_000);
    expect(res.isComplete).toBe(false);
  });

  it("mengembalikan BELUM_LENGKAP jika tahunPembelian null", () => {
    const res = hitungDepresiasiAset(10_000_000, 1_000_000, 5, null);
    expect(res.status).toBe("BELUM_LENGKAP");
    expect(res.isComplete).toBe(false);
  });

  it("mengembalikan BELUM_LENGKAP jika format tanggal tidak valid", () => {
    const res = hitungDepresiasiAset(10_000_000, 1_000_000, 5, "invalid-date");
    expect(res.status).toBe("BELUM_LENGKAP");
  });

  it("menghitung depresiasi garis lurus dengan benar", () => {
    // Harga: 10.000.000, Residu: 1.000.000, Umur: 5 tahun (60 bulan)
    // Dasar Depresiasi = 9.000.000
    // Depresiasi Tahunan = 1.800.000, Depresiasi Bulanan = 150.000
    const res = hitungDepresiasiAset(10_000_000, 1_000_000, 5, tglBeli2020, target2022);
    expect(res.status).toBe("AKTIF");
    expect(res.isComplete).toBe(true);
    expect(res.depresiasiTahunan).toBe(1_800_000);
    expect(res.depresiasiBulanan).toBe(150_000);
    expect(res.bulanTerpakai).toBe(25);
    expect(res.akumulasiDepresiasi).toBe(150_000 * 25);
    expect(res.nilaiBuku).toBe(10_000_000 - 150_000 * 25);
  });

  it("tidak menurunkan nilai buku di bawah nilai residu saat habis masa manfaat", () => {
    // 10 tahun setelah pembelian (umur ekonomis hanya 5 tahun)
    const target2030 = new Date("2030-01-01");
    const res = hitungDepresiasiAset(10_000_000, 1_000_000, 5, tglBeli2020, target2030);
    expect(res.status).toBe("HABIS_MANFAAT");
    expect(res.nilaiBuku).toBe(1_000_000);
    expect(res.akumulasiDepresiasi).toBe(9_000_000);
    expect(res.persenPenyusutan).toBe(100);
  });

  it("mengembalikan status BELUM_MULAI jika tanggal laporan sebelum tanggal beli", () => {
    const target2019 = new Date("2019-06-01");
    const res = hitungDepresiasiAset(10_000_000, 1_000_000, 5, tglBeli2020, target2019);
    expect(res.status).toBe("BELUM_MULAI");
    expect(res.nilaiBuku).toBe(10_000_000);
    expect(res.akumulasiDepresiasi).toBe(0);
    expect(res.persenPenyusutan).toBe(0);
  });

  it("menangani nilai residu nol", () => {
    const res = hitungDepresiasiAset(12_000_000, 0, 2, tglBeli2020, target2022);
    expect(res.status).toBe("HABIS_MANFAAT");
    expect(res.nilaiBuku).toBe(0);
  });
});

describe("calcNilaiBuku", () => {
  it("mengembalikan hargaBeli jika data tidak lengkap", () => {
    expect(calcNilaiBuku(5_000_000, null, null, null)).toBe(5_000_000);
  });

  it("mengembalikan nilai buku yang dihitung tepat", () => {
    const tglBeli = new Date("2023-01-01");
    const target = new Date("2024-01-01"); // 13 bulan
    // 12jt, residu 0, umur 2 thn (24 bln) -> 500.000 / bln -> 13 bln = 6.500.000 -> sisa 5.500.000
    const val = calcNilaiBuku(12_000_000, 0, 2, tglBeli, target);
    expect(val).toBe(5_500_000);
  });
});

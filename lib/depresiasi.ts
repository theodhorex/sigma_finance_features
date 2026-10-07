/**
 * Engine Perhitungan Depresiasi Aset Tetap (Straight-Line Method / Garis Lurus)
 * Sesuai kebijakan akuntansi internal Sigma Finance.
 */

export type AssetStatus = "BELUM_LENGKAP" | "AKTIF" | "HABIS_MANFAAT" | "BELUM_MULAI";

export interface AssetDepresiasiResult {
  hargaBeli: number;
  nilaiResidu: number;
  umurEkonomisThn: number;
  depresiasiTahunan: number;
  depresiasiBulanan: number;
  bulanTerpakai: number;
  akumulasiDepresiasi: number;
  nilaiBuku: number;
  persenPenyusutan: number; // 0 - 100%
  isComplete: boolean;
  status: AssetStatus;
}

/**
 * Menghitung depresiasi aset tetap secara lengkap.
 * 
 * Aturan:
 * 1. Straight-line method: (Harga Beli - Nilai Residu) / Umur Ekonomis
 * 2. Bulan pertama dihitung 1 bulan penuh
 * 3. Nilai buku tidak boleh berada di bawah nilai residu
 * 4. Jika kolom tahun pembelian, umur, atau nilai residu kosong:
 *    ditandai "BELUM_LENGKAP", tidak disusutkan, nilai buku = harga beli.
 * 
 * @param hargaBeli Harga perolehan aset
 * @param nilaiResidu Nilai sisa di akhir umur ekonomis
 * @param umurEkonomisThn Umur manfaat dalam tahun
 * @param tahunPembelian Tanggal aset mulai dibeli/diperoleh
 * @param targetDate Tanggal/periode laporan yang sedang dihitung (default: hari ini)
 */
export function hitungDepresiasiAset(
  hargaBeli: number | null | undefined,
  nilaiResidu: number | null | undefined,
  umurEkonomisThn: number | null | undefined,
  tahunPembelian: Date | string | null | undefined,
  targetDate: Date = new Date()
): AssetDepresiasiResult {
  const harga = Number(hargaBeli ?? 0);

  // Jika data depresiasi belum lengkap
  if (
    !tahunPembelian ||
    umurEkonomisThn === null ||
    umurEkonomisThn === undefined ||
    Number(umurEkonomisThn) <= 0 ||
    nilaiResidu === null ||
    nilaiResidu === undefined
  ) {
    return {
      hargaBeli: harga,
      nilaiResidu: 0,
      umurEkonomisThn: 0,
      depresiasiTahunan: 0,
      depresiasiBulanan: 0,
      bulanTerpakai: 0,
      akumulasiDepresiasi: 0,
      nilaiBuku: harga, // Tidak disusutkan
      persenPenyusutan: 0,
      isComplete: false,
      status: "BELUM_LENGKAP",
    };
  }

  const umurThn = Number(umurEkonomisThn);
  const residu = Number(nilaiResidu);
  const tglBeli = new Date(tahunPembelian);

  if (isNaN(tglBeli.getTime())) {
    return {
      hargaBeli: harga,
      nilaiResidu: residu,
      umurEkonomisThn: umurThn,
      depresiasiTahunan: 0,
      depresiasiBulanan: 0,
      bulanTerpakai: 0,
      akumulasiDepresiasi: 0,
      nilaiBuku: harga,
      persenPenyusutan: 0,
      isComplete: false,
      status: "BELUM_LENGKAP",
    };
  }

  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth();
  const purchaseYear = tglBeli.getFullYear();
  const purchaseMonth = tglBeli.getMonth();

  // Konvensi: bulan pembelian dihitung penuh 1 bulan
  const bulanTerpakai = (targetYear - purchaseYear) * 12 + (targetMonth - purchaseMonth) + 1;

  // Jika tanggal laporan lebih awal dari tanggal beli
  if (bulanTerpakai <= 0) {
    return {
      hargaBeli: harga,
      nilaiResidu: residu,
      umurEkonomisThn: umurThn,
      depresiasiTahunan: 0,
      depresiasiBulanan: 0,
      bulanTerpakai: 0,
      akumulasiDepresiasi: 0,
      nilaiBuku: harga,
      persenPenyusutan: 0,
      isComplete: true,
      status: "BELUM_MULAI",
    };
  }

  const dasarDepresiasi = Math.max(0, harga - residu);
  const umurBulanMaks = umurThn * 12;
  const depTahunan = dasarDepresiasi / umurThn;
  const depBulanan = dasarDepresiasi / umurBulanMaks;

  const bulanEfektif = Math.min(bulanTerpakai, umurBulanMaks);
  const akumulasiDepresiasi = depBulanan * bulanEfektif;
  const nilaiBuku = Math.max(residu, harga - akumulasiDepresiasi);

  const persenPenyusutan = dasarDepresiasi > 0
    ? Math.min(100, Math.round((akumulasiDepresiasi / dasarDepresiasi) * 100))
    : 0;

  const status: AssetStatus = bulanTerpakai >= umurBulanMaks ? "HABIS_MANFAAT" : "AKTIF";

  return {
    hargaBeli: harga,
    nilaiResidu: residu,
    umurEkonomisThn: umurThn,
    depresiasiTahunan: depTahunan,
    depresiasiBulanan: depBulanan,
    bulanTerpakai,
    akumulasiDepresiasi,
    nilaiBuku,
    persenPenyusutan,
    isComplete: true,
    status,
  };
}

/**
 * Shortcut pembantu untuk menghitung Nilai Buku aset.
 */
export function calcNilaiBuku(
  hargaBeli: number | null | undefined,
  nilaiResidu: number | null | undefined,
  umurThn: number | null | undefined,
  tahunPembelian: Date | string | null | undefined,
  targetDate: Date = new Date()
): number {
  return hitungDepresiasiAset(hargaBeli, nilaiResidu, umurThn, tahunPembelian, targetDate).nilaiBuku;
}

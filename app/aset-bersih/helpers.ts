import type { AssetStatus } from "@/lib/types/aset";

export interface AsetPreviewInput {
  hargaBeli: number;
  nilaiResidu?: number | null;
  umurEkonomisThn?: number | null;
  tahunPembelian?: string | Date | null;
}

export interface AsetPreviewResult {
  depresiasiBulanan: number;
  bulanTerpakai: number;
  akumulasiDepresiasi: number;
  nilaiBuku: number;
  persenPenyusutan: number;
  status: AssetStatus;
  isComplete: boolean;
}

/**
 * Kalkulasi preview depresiasi garis lurus di sisi client atau shared UI helpers.
 * Sesuai dengan kalkulasiAset di data layer server.
 */
export function calculateAsetPreview(
  input: AsetPreviewInput,
  targetDate: Date = new Date()
): AsetPreviewResult {
  const harga = Number(input.hargaBeli ?? 0);
  const residu =
    input.nilaiResidu !== null && input.nilaiResidu !== undefined
      ? Number(input.nilaiResidu)
      : null;
  const umurThn =
    input.umurEkonomisThn !== null && input.umurEkonomisThn !== undefined
      ? Number(input.umurEkonomisThn)
      : null;

  const tglBeli = input.tahunPembelian ? new Date(input.tahunPembelian) : null;
  const isValidDate = tglBeli && !isNaN(tglBeli.getTime());

  if (residu === null || !umurThn || umurThn <= 0 || !isValidDate) {
    return {
      depresiasiBulanan: 0,
      bulanTerpakai: 0,
      akumulasiDepresiasi: 0,
      nilaiBuku: Math.round(harga * 100) / 100,
      persenPenyusutan: 0,
      status: "BELUM_LENGKAP",
      isComplete: false,
    };
  }

  const targetYear = targetDate.getUTCFullYear();
  const targetMonth = targetDate.getUTCMonth();
  const purchaseYear = tglBeli.getUTCFullYear();
  const purchaseMonth = tglBeli.getUTCMonth();

  const bulanTerpakai =
    (targetYear - purchaseYear) * 12 + (targetMonth - purchaseMonth) + 1;

  if (bulanTerpakai <= 0) {
    return {
      depresiasiBulanan: 0,
      bulanTerpakai: 0,
      akumulasiDepresiasi: 0,
      nilaiBuku: Math.round(harga * 100) / 100,
      persenPenyusutan: 0,
      status: "BELUM_MULAI",
      isComplete: true,
    };
  }

  const dasar = Math.max(0, harga - residu);
  const umurBulanMaks = umurThn * 12;
  const depBulanan = dasar / umurBulanMaks;

  const bulanEfektif = Math.min(bulanTerpakai, umurBulanMaks);
  const akumulasiDepresiasi = depBulanan * bulanEfektif;
  const sisaBuku = Math.max(residu, harga - akumulasiDepresiasi);

  const persenPenyusutan =
    dasar > 0
      ? Math.min(100, Math.round((akumulasiDepresiasi / dasar) * 100))
      : 0;

  const status: AssetStatus =
    bulanTerpakai >= umurBulanMaks ? "HABIS_MANFAAT" : "AKTIF";

  return {
    depresiasiBulanan: Math.round(depBulanan * 100) / 100,
    bulanTerpakai,
    akumulasiDepresiasi: Math.round(akumulasiDepresiasi * 100) / 100,
    nilaiBuku: Math.round(sisaBuku * 100) / 100,
    persenPenyusutan,
    status,
    isComplete: true,
  };
}

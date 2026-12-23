// Mesin 2 (Tahap 69): hitungan daftar piutang per lini. Murni hitung, tidak menulis jurnal.
// Piutang = nilai diakui dikurangi penerimaan (nilai turunan). Jenis PENGADAAN adalah sisi pembelian: tidak punya hak tagih,
// jadi tidak ikut dijumlahkan ke akun Piutang (tetap tampil sebagai baris).
export const JENIS_PIUTANG = ["PROYEK", "PENJUALAN", "PENGADAAN"] as const;
export type JenisPiutang = (typeof JENIS_PIUTANG)[number];
export const LABEL_JENIS: Record<JenisPiutang, string> = { PROYEK: "Proyek", PENJUALAN: "Penjualan", PENGADAAN: "Pengadaan" };

export type MasukanPiutang = { jenis: JenisPiutang; harga: number; diterima: number };

/** Sisa piutang satu baris (bulat ke sen). Pengadaan selalu 0. */
export function sisaPiutang(x: MasukanPiutang): number {
  if (x.jenis === "PENGADAAN") return 0;
  return Math.max(0, Math.round((x.harga - x.diterima) * 100) / 100);
}

/** Lunas bila ada nilai dan sisa di bawah Rp1. Pengadaan tidak pernah dianggap belum lunas. */
export const lunas = (x: MasukanPiutang): boolean => x.harga > 0 && sisaPiutang(x) < 1;

/** Total akun Piutang: hanya baris berhak tagih yang belum lunas. */
export function totalPiutang(baris: MasukanPiutang[]): { total: number; belumLunas: number; pengadaanDikecualikan: number } {
  let total = 0, belumLunas = 0, pengadaanDikecualikan = 0;
  for (const b of baris) {
    if (b.jenis === "PENGADAAN") { pengadaanDikecualikan++; continue; }
    if (b.harga > 0 && !lunas(b)) { total += sisaPiutang(b); belumLunas++; }
  }
  return { total: Math.round(total * 100) / 100, belumLunas, pengadaanDikecualikan };
}

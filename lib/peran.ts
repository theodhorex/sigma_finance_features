// Peta peran akun: mesin hanya mengenal PERAN, tiap pemasangan menunjuk akunnya sendiri (Pengaturan > Peta Peran Akun).
// Baris dengan companyId "" berlaku untuk semua lini; baris ber-companyId menimpanya untuk lini itu saja (mis. kas lini utama).
export const PERAN = {
  KAS: "Kas dan bank lini",
  PIUTANG: "Piutang usaha",
  PIUTANG_LAIN: "Piutang lain-lain",
  PERSEDIAAN: "Persediaan",
  PDP: "Pekerjaan dalam proses (proyek)",
  SEWA_DIMUKA: "Sewa dibayar di muka",
  ASET_TETAP: "Aset tetap",
  AKUM_SUSUT: "Akumulasi penyusutan",
  TUNGGU_KELUAR: "Pengeluaran menunggu klasifikasi",
  TUNGGU_MASUK: "Penerimaan menunggu klasifikasi",
  UTANG_PINJAMAN: "Utang pinjaman",
  UANG_MUKA: "Uang muka pelanggan",
  UTANG_PPN: "Utang PPN",
  MODAL_DISETOR: "Modal disetor",
  MODAL_PEMILIK: "Modal / kontribusi pemilik",
  LABA_DITAHAN: "Saldo laba ditahan",
  LAWAN_SALDO_AWAL: "Lawan selisih saldo awal",
  PENDAPATAN_PROYEK: "Pendapatan proyek",
  PENJUALAN: "Pendapatan penjualan produk",
  RETUR: "Retur dan pengembalian penjualan",
  PENDAPATAN_LAIN: "Pendapatan lain-lain",
  HPP_PROYEK: "HPP proyek",
  HPP_PENJUALAN: "HPP penjualan produk",
  PERLENGKAPAN: "Beban perlengkapan (di bawah batas aset)",
  BEBAN_SEWA: "Beban sewa",
  BEBAN_SUSUT: "Beban penyusutan",
  BEBAN_PAJAK: "Beban pajak penghasilan",
} as const;
export type Peran = keyof typeof PERAN;
export const adalahPeran = (v: string): v is Peran => Object.prototype.hasOwnProperty.call(PERAN, v);

/** Pembaca peran: P("KAS", idLini). */
export type PetaPeran = ((peran: Peran, companyId?: string | null) => string) & {
  /** Kode akun bila sudah ditunjuk, selain itu null (untuk tampilan; tidak pernah melempar galat). */
  cari: (peran: Peran, companyId?: string | null) => string | null;
};

type BarisPeran = { companyId: string; peran: string; akunKode: string };

export function buatPetaPeran(baris: BarisPeran[]): PetaPeran {
  const m = new Map(baris.map((b) => [`${b.companyId}|${b.peran}`, b.akunKode]));
  const cari = (peran: Peran, companyId?: string | null) => (companyId ? m.get(`${companyId}|${peran}`) : undefined) ?? m.get(`|${peran}`) ?? null;
  const ambil = (peran: Peran, companyId?: string | null) => {
    const k = cari(peran, companyId);
    if (!k) throw new Error(`Peran akun "${PERAN[peran]}" belum ditunjuk. Isi di Pengaturan › Peta Peran Akun.`);
    return k;
  };
  return Object.assign(ambil, { cari });
}

export async function muatPeran(tx: { peranAkun: { findMany: () => Promise<BarisPeran[]> } }): Promise<PetaPeran> {
  return buatPetaPeran(await tx.peranAkun.findMany());
}

// Penyusutan garis lurus (port lib/depresiasi.ts lama), versi jadwal bulanan untuk tabel PenyusutanAset.
// Konvensi: bulan pembelian dihitung 1 bulan penuh; nilai buku tidak turun di bawah nilai residu;
// data tidak lengkap (tanggal/umur/residu kosong) -> tidak disusutkan.

export interface AsetUntukSusut {
  hargaBeli: number;
  nilaiResidu: number | null;
  umurEkonomisThn: number | null;
  tahunPembelian: Date | null; // DATE (UTC)
}

export interface BarisSusut {
  tahun: number;
  bulan: number; // 1-12
  nominal: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function dataSusutLengkap(a: AsetUntukSusut): boolean {
  return a.tahunPembelian !== null && a.umurEkonomisThn !== null && a.umurEkonomisThn > 0 && a.nilaiResidu !== null;
}

/**
 * Jadwal penyusutan bulanan dari bulan pembelian sampai min(sampai, akhir umur ekonomis).
 * Akumulasi kumulatif dibulatkan per bulan, sehingga jumlah seluruh jadwal = (harga - residu) persis.
 */
export function jadwalPenyusutan(a: AsetUntukSusut, sampaiTahun: number, sampaiBulan: number): BarisSusut[] {
  if (!dataSusutLengkap(a)) return [];
  const beli = a.tahunPembelian as Date;
  const umurBulan = Math.round((a.umurEkonomisThn as number) * 12);
  const basis = Math.max(0, a.hargaBeli - (a.nilaiResidu as number));
  if (basis <= 0 || umurBulan <= 0) return [];

  const mulai = beli.getUTCFullYear() * 12 + beli.getUTCMonth();
  const akhir = Math.min(sampaiTahun * 12 + (sampaiBulan - 1), mulai + umurBulan - 1);
  const out: BarisSusut[] = [];
  let prev = 0;
  for (let idx = mulai; idx <= akhir; idx++) {
    const k = idx - mulai + 1;
    const cum = k >= umurBulan ? round2(basis) : round2((basis * k) / umurBulan);
    const nominal = round2(cum - prev);
    prev = cum;
    if (nominal > 0) out.push({ tahun: Math.floor(idx / 12), bulan: (idx % 12) + 1, nominal });
  }
  return out;
}

export function nilaiBuku(hargaBeli: number, jadwal: BarisSusut[]): number {
  return round2(hargaBeli - jadwal.reduce((s, r) => s + r.nominal, 0));
}

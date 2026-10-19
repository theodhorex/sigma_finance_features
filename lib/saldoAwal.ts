import { JenisEfek, NeracaKategori, PosisiMutasi, SumberJurnal } from "@prisma/client";
import { hitungDepresiasiAset } from "./depresiasi";

/**
 * Jurnal pembukaan (sumber = SALDO_AWAL) dari file acuan Aset / Liabilitas / Kas.
 * Dibedakan lewat prefiks deskripsi supaya upload ulang hanya mengganti jurnal miliknya sendiri.
 */
export const TAG_SALDO_AWAL_ASET = "[SALDO_AWAL:ASET]";
export const TAG_SALDO_AWAL_LIABILITAS = "[SALDO_AWAL:LIABILITAS]";
export const TAG_SALDO_AWAL_KAS = "[SALDO_AWAL:KAS]";
export const TAG_BAYAR_LIABILITAS = "[BAYAR_LIABILITAS]";
export const TAG_DEPRESIASI = "[DEPRESIASI";

export const KAT_KAS = "Kas Berjalan";
export const KAT_ASET_TETAP = "Aset Tetap";
export const KAT_AKUMULASI = "Akumulasi Penyusutan Aset Tetap";
export const KAT_MODAL = "Modal Pemilik";

export interface DraftSaldoAwal {
  tanggal: Date;
  kategoriNeraca: NeracaKategori;
  kategoriTujuan: string;
  nominal: number;
  posisi: PosisiMutasi;
  jenisEfek: JenisEfek;
  sumber: SumberJurnal;
  deskripsi: string;
}

interface AsetRow {
  hargaBeli: number;
  nilaiResidu: number | null;
  umurEkonomisThn: number | null;
  tahunPembelian: Date | null;
}

interface LiabilitasRow {
  kategori: string;
  sisa: number;
  mataUang: string;
}

function entry(
  tanggal: Date,
  kategoriNeraca: NeracaKategori,
  kategoriTujuan: string,
  nominal: number,
  posisi: PosisiMutasi,
  jenisEfek: JenisEfek,
  deskripsi: string
): DraftSaldoAwal {
  return { tanggal, kategoriNeraca, kategoriTujuan, nominal, posisi, jenisEfek, sumber: "SALDO_AWAL", deskripsi };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Saldo bersih (debit - kredit) jurnal transaksi yang sudah ada per akun, kunci `${pilar}:${nama}`. */
export type SaldoExisting = Map<string, number>;

interface TargetAkun {
  pilar: NeracaKategori;
  nama: string;
  /** Saldo bersih yang diinginkan sebagai debit - kredit (debit positif). */
  net: number;
}

/**
 * Rekonsiliasi: file acuan adalah patokan saldo pada tanggal cutoff. Jurnal saldo awal hanya mencatat
 * SELISIH antara target dan jurnal transaksi yang sudah ada, sehingga penambahan aset/hutang yang sudah
 * masuk lewat Pemasukan/Pengeluaran tidak terhitung dua kali. Modal Pemilik menjadi penyeimbang.
 */
function rekonsiliasi(
  targets: TargetAkun[],
  existing: SaldoExisting,
  cutoff: Date,
  tag: string,
  label: string
): DraftSaldoAwal[] {
  const out: DraftSaldoAwal[] = [];
  let sumNet = 0;
  for (const t of targets) {
    const delta = round2(t.net - (existing.get(`${t.pilar}:${t.nama}`) ?? 0));
    if (Math.abs(delta) < 0.01) continue;
    sumNet += delta;
    out.push(
      entry(cutoff, t.pilar, t.nama, Math.abs(delta), delta > 0 ? "DEBIT" : "KREDIT", "UTAMA", `${tag} ${label} ${t.nama}`)
    );
  }
  sumNet = round2(sumNet);
  if (Math.abs(sumNet) >= 0.01) {
    out.push(
      entry(cutoff, "EKUITAS", KAT_MODAL, Math.abs(sumNet), sumNet > 0 ? "KREDIT" : "DEBIT", "SEKUNDER", `${tag} Penyeimbang saldo awal`)
    );
  }
  return out;
}

/** Target: Aset Tetap = total harga perolehan, Akumulasi Penyusutan = akumulasi s.d. cutoff (kredit). */
export function buildSaldoAwalAset(
  rows: AsetRow[],
  cutoff: Date,
  existing: SaldoExisting = new Map()
): DraftSaldoAwal[] {
  let harga = 0;
  let akumulasi = 0;
  for (const r of rows) {
    const dep = hitungDepresiasiAset(r.hargaBeli, r.nilaiResidu, r.umurEkonomisThn, r.tahunPembelian, cutoff);
    harga += r.hargaBeli;
    akumulasi += dep.akumulasiDepresiasi;
  }
  return rekonsiliasi(
    [
      { pilar: "ASET", nama: KAT_ASET_TETAP, net: round2(harga) },
      { pilar: "ASET", nama: KAT_AKUMULASI, net: -round2(akumulasi) },
    ],
    existing,
    cutoff,
    TAG_SALDO_AWAL_ASET,
    "Saldo awal"
  );
}

/**
 * Target: tiap Hutang = sum(sisa) per kategori di file (kredit). `kategoriLain` = kategori liabilitas
 * lain yang tidak ada di file; targetnya 0 karena file acuan adalah patokan seluruh hutang.
 */
export function buildSaldoAwalLiabilitas(
  rows: LiabilitasRow[],
  cutoff: Date,
  existing: SaldoExisting = new Map(),
  kategoriLain: string[] = []
): DraftSaldoAwal[] {
  const perKategori = new Map<string, number>();
  for (const k of kategoriLain) perKategori.set(k.trim(), 0);
  for (const r of rows) {
    if (r.sisa <= 0) continue;
    const key = r.kategori.trim();
    perKategori.set(key, (perKategori.get(key) ?? 0) + r.sisa);
  }
  return rekonsiliasi(
    Array.from(perKategori, ([nama, sum]) => ({ pilar: "LIABILITAS" as const, nama, net: -round2(sum) })),
    existing,
    cutoff,
    TAG_SALDO_AWAL_LIABILITAS,
    "Saldo awal"
  );
}

/** Dr Kas Berjalan / Cr Modal Pemilik. */
export function buildSaldoAwalKas(nominal: number, cutoff: Date): DraftSaldoAwal[] {
  const n = round2(Math.abs(nominal));
  if (n <= 0) return [];
  const kasDebit = nominal > 0;
  return [
    entry(cutoff, "ASET", KAT_KAS, n, kasDebit ? "DEBIT" : "KREDIT", "UTAMA", `${TAG_SALDO_AWAL_KAS} Saldo kas awal`),
    entry(cutoff, "EKUITAS", KAT_MODAL, n, kasDebit ? "KREDIT" : "DEBIT", "SEKUNDER", `${TAG_SALDO_AWAL_KAS} Penyeimbang saldo kas awal`),
  ];
}

/**
 * Penyusutan bulanan (Opsi B1): Dr Modal Pemilik / Cr Akumulasi Penyusutan.
 * Selisih akumulasi akhir bulan dikurangi akumulasi akhir bulan sebelumnya, tapi tidak
 * lebih awal dari cutoff (sebelum itu sudah tercakup di saldo awal).
 */
export function buildPenyusutanBulanan(
  rows: AsetRow[],
  year: number,
  month: number,
  cutoff: Date
): DraftSaldoAwal[] {
  const akhir = new Date(year, month + 1, 0, 23, 59, 59, 999);
  const awal = new Date(year, month, 0, 23, 59, 59, 999); // akhir bulan sebelumnya
  if (akhir <= cutoff) return [];
  const pembanding = awal > cutoff ? awal : cutoff;

  let delta = 0;
  for (const r of rows) {
    const a = hitungDepresiasiAset(r.hargaBeli, r.nilaiResidu, r.umurEkonomisThn, r.tahunPembelian, akhir);
    const b = hitungDepresiasiAset(r.hargaBeli, r.nilaiResidu, r.umurEkonomisThn, r.tahunPembelian, pembanding);
    delta += a.akumulasiDepresiasi - b.akumulasiDepresiasi;
  }
  delta = round2(delta);
  if (delta <= 0) return [];

  const tag = `${TAG_DEPRESIASI}:${year}-${String(month + 1).padStart(2, "0")}]`;
  return [
    entry(akhir, "EKUITAS", KAT_MODAL, delta, "DEBIT", "SEKUNDER", `${tag} Beban penyusutan bulanan`),
    entry(akhir, "ASET", KAT_AKUMULASI, delta, "KREDIT", "UTAMA", `${tag} Akumulasi penyusutan bulanan`),
  ];
}

export function tagDepresiasi(year: number, month: number): string {
  return `${TAG_DEPRESIASI}:${year}-${String(month + 1).padStart(2, "0")}]`;
}

/** Dr Hutang / Cr Kas Berjalan saat pembayaran liabilitas. */
export function buildBayarLiabilitas(
  kategori: string,
  nominal: number,
  tanggal: Date,
  nama: string
): DraftSaldoAwal[] {
  const n = round2(nominal);
  const desc = `${TAG_BAYAR_LIABILITAS} Bayar ${nama}`;
  return [
    { ...entry(tanggal, "LIABILITAS", kategori.trim(), n, "DEBIT", "SEKUNDER", desc), sumber: "ADJUSTMENT" },
    { ...entry(tanggal, "ASET", KAT_KAS, n, "KREDIT", "UTAMA", desc), sumber: "ADJUSTMENT" },
  ];
}

/** Total debit harus sama dengan total kredit. */
export function isBalanced(entries: { nominal: number; posisi: PosisiMutasi }[]): boolean {
  let d = 0;
  let k = 0;
  for (const e of entries) {
    if (e.posisi === "DEBIT") d += e.nominal;
    else k += e.nominal;
  }
  return Math.abs(d - k) < 0.01;
}

// Daftar aset tetap: penyusutan metode GARIS LURUS = (harga - nilai residu) / umur (bulan).
// Aset "AWAL" = sudah ada sebelum bulan mulai pencatatan (diisi/diubah manual): disusutkan mulai BULAN PEMBELIAN (cocok dengan saldo awal akun 1-5900 V7).
// Aset "OTOMATIS" = lahir dari transaksi pengeluaran >= batas aset (nama, harga, tanggal ikut transaksi; tidak bisa dihapus di sini):
// disusutkan mulai BULAN SETELAH pembelian (aturan V7). Aturan yang sama dipakai mesin jurnal di lib/mesin.ts.
import { prisma } from "@/lib/prisma";
import { BULAN_PENCATATAN, bulanDariTanggal, labelBulan, rentang, tanggalUtc } from "@/lib/periode";
import { parseAngka } from "@/lib/format";
import { bulanTerkunciLini, daftarCompany, idUtama } from "@/lib/company";
import { muatPeran } from "@/lib/peran";
import type { Hasil } from "@/lib/pengaturan";

export const selisihBulan = (dari: string, ke: string): number =>
  (Number(ke.slice(0, 4)) - Number(dari.slice(0, 4))) * 12 + Number(ke.slice(5)) - Number(dari.slice(5));

export type StatusSusut = "BELUM" | "AKTIF" | "HABIS";
export type Susut = { perBulan: number; bulanTerhitung: number; akumulasi: number; nilaiBuku: number; status: StatusSusut };

export type Metode = "GARIS_LURUS" | "SALDO_MENURUN" | "TANPA_SUSUT";
export type DasarSusut = { tanggal: Date; harga: number; umur: number; residu: number; otomatis: boolean; metode?: Metode };

/** Jumlah bulan penyusutan yang sudah berjalan sampai akhir `bulan` (aset awal mulai di bulan pembelian, aset otomatis bulan berikutnya). */
export function bulanTersusut(tanggal: Date, umur: number, otomatis: boolean, bulan: string): number {
  const ke = selisihBulan(bulanDariTanggal(tanggal), bulan);
  return Math.min(Math.max(ke - (otomatis ? 1 : 0) + 1, 0), umur);
}

/**
 * Akumulasi penyusutan sesudah `n` bulan (n sudah dibatasi 0..umur).
 * GARIS_LURUS: (harga - residu) / umur per bulan (rumus lama, tidak diubah).
 * SALDO_MENURUN: tarif ganda 2/umur per bulan atas nilai buku, tidak turun di bawah residu; bulan terakhir menghabiskan sisa sampai residu.
 */
function akumulasiSesudah(a: DasarSusut, n: number): number {
  const metode = a.metode ?? "GARIS_LURUS";
  if (metode === "TANPA_SUSUT" || n <= 0 || a.umur <= 0) return 0;
  const depresiabel = Math.max(0, a.harga - a.residu);
  if (metode === "GARIS_LURUS") return (depresiabel / a.umur) * n;
  if (n >= a.umur) return depresiabel;
  const tarif = Math.min(2 / a.umur, 1);
  return Math.min(depresiabel, a.harga - a.harga * Math.pow(1 - tarif, n));
}

/** Penyusutan yang dibebankan pada SATU bulan (dipakai mesin jurnal). Nol bila belum mulai, sudah habis, atau tanpa penyusutan. */
export function susutBulanIni(a: DasarSusut, bulan: string): number {
  const ke = selisihBulan(bulanDariTanggal(a.tanggal), bulan), awal = a.otomatis ? 1 : 0;
  if (ke < awal || ke >= awal + a.umur) return 0;
  const n = ke - awal + 1;
  return akumulasiSesudah(a, n) - akumulasiSesudah(a, n - 1);
}

/** Penyusutan satu aset sampai akhir `bulan` ("2026-11"). */
export function hitungSusut(a: DasarSusut, bulan: string): Susut {
  const n = bulanTersusut(a.tanggal, a.umur, a.otomatis, bulan);
  const metode = a.metode ?? "GARIS_LURUS", m = Math.max(n, 1);
  // Per bulan = beban bulan terakhir yang sudah berjalan (saldo menurun berubah tiap bulan; garis lurus tetap).
  const perBulan = metode === "TANPA_SUSUT" || a.umur <= 0 ? 0 : akumulasiSesudah(a, m) - akumulasiSesudah(a, m - 1);
  const akumulasi = Math.round(akumulasiSesudah(a, n) * 100) / 100;
  const tanpa = metode === "TANPA_SUSUT";
  return { perBulan, bulanTerhitung: n, akumulasi, nilaiBuku: Math.round((a.harga - akumulasi) * 100) / 100, status: tanpa ? "BELUM" : n === 0 ? "BELUM" : n >= a.umur ? "HABIS" : "AKTIF" };
}

export type IsianAset = {
  nama?: unknown; kode?: unknown; kategori?: unknown; lokasi?: unknown; tanggal?: unknown;
  harga?: unknown; umurBulan?: unknown; nilaiResidu?: unknown; catatan?: unknown; metode?: unknown; companyId?: unknown; akunLawan?: unknown;
};
const METODE: readonly Metode[] = ["GARIS_LURUS", "SALDO_MENURUN", "TANPA_SUSUT"];
const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });
const teks = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const teksAtauNull = (v: unknown) => teks(v) || null;
const AWAL_PENCATATAN = BULAN_PENCATATAN[0]; // aset awal harus dibeli sebelum bulan ini

/** Bulan terkunci yang ikut terpengaruh bila penyusutan aset yang diperoleh pada `tanggal` berubah (mulai bulan setelah perolehan). */
async function bulanTerkunciTerdampak(tanggal: Date, companyId: string): Promise<string | null> {
  const dari = bulanDariTanggal(tanggal);
  return bulanTerkunciLini(companyId, ...BULAN_PENCATATAN.filter((b) => b > dari));
}

type Data = { nama: string; kode: string | null; kategori: string | null; lokasi: string | null; tanggalPerolehan: Date; harga: number; umurBulan: number; nilaiResidu: number; catatan: string | null; metode: Metode };

function periksa(b: IsianAset): { data: Data } | { error: string } {
  const nama = teks(b.nama);
  if (!nama) return { error: "Nama aset wajib diisi." };
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks(b.tanggal));
  const tanggal = t ? tanggalUtc(Number(t[1]), Number(t[2]), Number(t[3])) : null;
  if (!tanggal) return { error: "Tanggal pembelian tidak valid." };
  const metode = (b.metode === "" || b.metode == null ? "GARIS_LURUS" : METODE.find((m) => m === b.metode)) as Metode | undefined;
  if (!metode) return { error: "Metode penyusutan harus Garis lurus, Saldo menurun, atau Tanpa penyusutan." };
  const harga = parseAngka(b.harga), residu = b.nilaiResidu === "" || b.nilaiResidu == null ? 0 : parseAngka(b.nilaiResidu), umur = metode === "TANPA_SUSUT" ? Number(b.umurBulan || 0) : Number(b.umurBulan);
  if (!Number.isFinite(harga) || harga <= 0) return { error: "Harga harus angka lebih dari 0." };
  if (metode === "TANPA_SUSUT" ? !Number.isInteger(umur) || umur < 0 || umur > 600 : !Number.isInteger(umur) || umur < 1 || umur > 600) return { error: "Umur (bulan) harus bilangan bulat 1 sampai 600." };
  if (!Number.isFinite(residu) || residu < 0 || residu >= harga) return { error: "Nilai residu harus 0 atau lebih, dan lebih kecil dari harga." };
  return { data: { nama, kode: teksAtauNull(b.kode), kategori: teksAtauNull(b.kategori), lokasi: teksAtauNull(b.lokasi), tanggalPerolehan: tanggal, harga, umurBulan: umur, nilaiResidu: residu, catatan: teksAtauNull(b.catatan), metode } };
}

// Aset manual: dibeli sebelum bulan mulai = sudah tercakup saldo awal (tanpa jurnal); dibeli sejak bulan mulai = perolehannya
// ikut dicatat sebagai entri Jurnal Umum (Debit aset tetap, Kredit akun pembayar) yang ditandai [aset:id] supaya ikut berubah/terhapus.
const tanda = (id: string) => `[aset:${id}]`;
const jurnalPerolehan = (id: string) => prisma.koreksi.findFirst({ where: { alasan: { contains: tanda(id) } } });

/** Memeriksa akun pembayar dan menyiapkan entri Jurnal Umum perolehan aset (hanya untuk pembelian sejak bulan mulai). */
async function siapkanPerolehan(b: IsianAset, d: Data, companyId: string) {
  const periode = bulanDariTanggal(d.tanggalPerolehan);
  if (!BULAN_PENCATATAN.includes(periode)) return { error: "Tanggal pembelian di luar periode pencatatan." };
  const akunAset = (await muatPeran(prisma)).cari("ASET_TETAP", companyId), akunLawan = teks(b.akunLawan);
  if (!akunAset) return { error: "Akun aset tetap belum diatur (Pengaturan › Peta Peran Akun)." };
  if (!akunLawan || akunLawan === akunAset) return { error: "Pilih akun pembayar (mis. kas/bank atau utang)." };
  if (!(await prisma.akun.findUnique({ where: { kode: akunLawan } }))) return { error: `Akun ${akunLawan} tidak ada di bagan akun.` };
  return {
    kepala: { companyId, tanggal: d.tanggalPerolehan, periode, uraian: `Pembelian aset: ${d.nama}`.slice(0, 190) },
    baris: [{ urut: 1, akunKode: akunAset, debit: d.harga, kredit: 0 }, { urut: 2, akunKode: akunLawan, debit: 0, kredit: d.harga }],
  };
}

export async function tambahAset(b: IsianAset): Promise<Hasil> {
  const r = periksa(b);
  if ("error" in r) return gagal(r.error);
  const companyId = teks(b.companyId) || (await idUtama());
  if (!(await daftarCompany()).some((c) => c.id === companyId && c.aktif && !c.teknis && c.fiturAset)) return gagal("Lini ini tidak memakai fitur Aset.");
  const sejak = r.data.tanggalPerolehan >= rentang(AWAL_PENCATATAN).mulai;
  const k = (await bulanTerkunciTerdampak(r.data.tanggalPerolehan, companyId)) ?? (await bulanTerkunciLini(companyId, bulanDariTanggal(r.data.tanggalPerolehan)));
  if (k) return gagal(`Periode ${k} sudah dikunci; aset baru akan mengubahnya. Buka kunci dulu.`, 409);
  const j = sejak ? await siapkanPerolehan(b, r.data, companyId) : null;
  if (j && "error" in j) return gagal(j.error!);
  await prisma.$transaction(async (tx) => {
    const a = await tx.aset.create({ data: { ...r.data, companyId, sumber: "AWAL" } });
    if (j) await tx.koreksi.create({ data: { ...j.kepala!, alasan: `Perolehan aset manual ${tanda(a.id)}`, baris: { create: j.baris } } });
  });
  return { ok: true };
}

export async function ubahAset(id: string, b: IsianAset): Promise<Hasil> {
  const lama = await prisma.aset.findUnique({ where: { id } });
  if (!lama) return gagal("Aset tidak ditemukan (mungkin sudah dihapus).", 404);
  const otomatis = lama.sumber === "OTOMATIS";
  // Aset otomatis: nama, harga, tanggal ikut transaksi asalnya, jadi nilai dari formulir untuk ketiganya diabaikan.
  const r = periksa(otomatis ? { ...b, nama: lama.nama, harga: String(lama.harga), tanggal: lama.tanggalPerolehan.toISOString().slice(0, 10) } : b);
  if ("error" in r) return gagal(r.error);
  const jurnal = otomatis ? null : await jurnalPerolehan(id);
  const sejak = r.data.tanggalPerolehan >= rentang(AWAL_PENCATATAN).mulai;
  if (!otomatis && sejak !== !!jurnal) return gagal(`Tanggal tidak bisa dipindah melewati ${labelBulan(AWAL_PENCATATAN)}. Hapus aset ini lalu tambahkan lagi.`);
  const j = jurnal ? await siapkanPerolehan(b, r.data, lama.companyId) : null;
  if (j && "error" in j) return gagal(j.error!);
  if (jurnal) {
    const k = await bulanTerkunciLini(lama.companyId, jurnal.periode, j!.kepala!.periode);
    if (k) return gagal(`Periode ${k} sudah dikunci. Buka kunci dulu.`, 409);
  }
  const finansial = Number(lama.harga) !== r.data.harga || lama.umurBulan !== r.data.umurBulan || Number(lama.nilaiResidu) !== r.data.nilaiResidu || lama.tanggalPerolehan.getTime() !== r.data.tanggalPerolehan.getTime() || lama.metode !== r.data.metode;
  if (finansial) {
    const k = await bulanTerkunciTerdampak(lama.tanggalPerolehan < r.data.tanggalPerolehan ? lama.tanggalPerolehan : r.data.tanggalPerolehan, lama.companyId);
    if (k) return gagal(`Periode ${k} sudah dikunci; perubahan harga/tanggal/umur/residu/metode akan mengubah penyusutannya. Buka kunci dulu.`, 409);
  }
  await prisma.aset.update({ where: { id }, data: otomatis
    ? { kode: r.data.kode, kategori: r.data.kategori, lokasi: r.data.lokasi, umurBulan: r.data.umurBulan, nilaiResidu: r.data.nilaiResidu, catatan: r.data.catatan, metode: r.data.metode }
    : r.data });
  if (jurnal) await prisma.$transaction([prisma.koreksiBaris.deleteMany({ where: { koreksiId: jurnal.id } }), prisma.koreksi.update({ where: { id: jurnal.id }, data: { ...j!.kepala!, baris: { create: j!.baris } } })]);
  return { ok: true };
}

export async function hapusAset(id: string): Promise<Hasil> {
  const a = await prisma.aset.findUnique({ where: { id } });
  if (!a) return gagal("Aset tidak ditemukan (mungkin sudah dihapus).", 404);
  if (a.sumber === "OTOMATIS") return gagal("Aset ini lahir dari transaksi pengeluaran, jadi tidak bisa dihapus di sini. Untuk menghapusnya, ubah keputusan transaksinya di menu Jurnal Umum (mis. Tidak Input), lalu Hitung ulang.", 409);
  const k = await bulanTerkunciTerdampak(a.tanggalPerolehan, a.companyId);
  if (k) return gagal(`Periode ${k} sudah dikunci; menghapus aset akan mengubah penyusutannya. Buka kunci dulu.`, 409);
  const jurnal = await jurnalPerolehan(id);
  if (jurnal && (await bulanTerkunciLini(a.companyId, jurnal.periode))) return gagal(`Periode ${jurnal.periode} sudah dikunci. Buka kunci dulu.`, 409);
  await prisma.$transaction([prisma.koreksi.deleteMany({ where: { alasan: { contains: tanda(id) } } }), prisma.aset.delete({ where: { id } })]);
  return { ok: true };
}

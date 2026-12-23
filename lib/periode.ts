// Pembantu periode bulanan. Semua tanggal dipakai sebagai UTC tengah malam (kolom @db.Date).

export const NAMA_BULAN = [
  "", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
  "Agustus", "September", "Oktober", "November", "Desember",
];

/** "2026-06" bila valid, selain itu null. */
export function bulanValid(nilai: string | null | undefined): string | null {
  return nilai && /^\d{4}-(0[1-9]|1[0-2])$/.test(nilai) ? nilai : null;
}

export function bulanDariTanggal(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Awal bulan (inklusif) dan awal bulan berikutnya (eksklusif). */
export function rentang(bulan: string): { mulai: Date; berikut: Date } {
  const [t, b] = bulan.split("-").map(Number);
  return { mulai: new Date(Date.UTC(t, b - 1, 1)), berikut: new Date(Date.UTC(t, b, 1)) };
}

/** Hari terakhir bulan sebelumnya, mis. awal "2026-06" -> 2026-05-31. */
export function hariSebelum(bulan: string): Date {
  const { mulai } = rentang(bulan);
  return new Date(mulai.getTime() - 86400000);
}

export function labelBulan(bulan: string): string {
  const [t, b] = bulan.split("-").map(Number);
  return `${NAMA_BULAN[b]} ${t}`;
}

export function tanggalUtc(y: number, m: number, d: number): Date | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
}

export function formatTanggalId(d: Date): string {
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

/**
 * Bulan pertama pembukuan. Bawaan Januari 2026; tiap pemasangan (perusahaan) boleh menggantinya lewat
 * NEXT_PUBLIC_PENCATATAN_MULAI=YYYY-MM di .env, lalu web dinyalakan ulang.
 */
export const BULAN_MULAI = bulanValid(process.env.NEXT_PUBLIC_PENCATATAN_MULAI) ?? "2026-01";

/** Tahun pertama pembukuan. */
export const TAHUN_AWAL = Number(BULAN_MULAI.slice(0, 4));

/** Semua bulan pencatatan: dari bulan mulai sampai Desember tahun depan (tahun baru tidak perlu diubah di kode). */
export const BULAN_PENCATATAN: string[] = (() => {
  const akhir = Math.max(TAHUN_AWAL, new Date().getFullYear()) + 1;
  const hasil: string[] = [];
  for (let t = TAHUN_AWAL; t <= akhir; t++) for (let b = 1; b <= 12; b++) hasil.push(`${t}-${String(b).padStart(2, "0")}`);
  return hasil.filter((x) => x >= BULAN_MULAI);
})();

/** Bulan "YYYY-MM" saat ini (waktu server). */
export function bulanSekarang(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`;
}

/** Semua bulan untuk dropdown: Januari-Desember penuh dari tahun awal sampai tahun depan. */
export function semuaBulan(): string[] {
  const akhir = Math.max(TAHUN_AWAL, new Date().getFullYear()) + 1;
  const hasil: string[] = [];
  for (let t = TAHUN_AWAL; t <= akhir; t++) for (let b = 1; b <= 12; b++) hasil.push(`${t}-${String(b).padStart(2, "0")}`);
  return hasil;
}

export type StatusBulan = "AKTIF" | "BELUM_OPERASIONAL" | "BELUM_BERLANGSUNG";

/** BELUM_OPERASIONAL = sebelum bulan mulai; BELUM_BERLANGSUNG = setelah bulan berjalan; selain itu AKTIF. */
export function statusBulan(bulan: string): StatusBulan {
  if (bulan < BULAN_PENCATATAN[0]) return "BELUM_OPERASIONAL";
  if (bulan > bulanSekarang()) return "BELUM_BERLANGSUNG";
  return "AKTIF";
}

/** Keterangan di Catatan atas Laporan Keuangan untuk bulan yang tidak berisi angka. */
export const KETERANGAN_BULAN_KOSONG: Record<Exclude<StatusBulan, "AKTIF">, string> = {
  BELUM_OPERASIONAL: "Perusahaan belum menjalankan operasional",
  BELUM_BERLANGSUNG: "Belum berlangsung",
};

const BULAN_PENDEK = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** 2026-11-05 -> "5 Nov 2026" */
export function tanggalPendek(d: Date): string {
  return `${d.getUTCDate()} ${BULAN_PENDEK[d.getUTCMonth() + 1]} ${d.getUTCFullYear()}`;
}

/** Hari terakhir bulan, mis. "2026-11" -> 30. */
export function hariTerakhir(bulan: string): number {
  const [t, b] = bulan.split("-").map(Number);
  return new Date(Date.UTC(t, b, 0)).getUTCDate();
}

/** "2026-11" -> "1 – 30 November 2026" (teks periode di judul laporan). */
export function periodeTeks(bulan: string): string {
  return `1 – ${hariTerakhir(bulan)} ${labelBulan(bulan)}`;
}

/** "2026-11" -> "30 November 2026" (tanggal neraca). */
export function tanggalAkhirTeks(bulan: string): string {
  return `${hariTerakhir(bulan)} ${labelBulan(bulan)}`;
}

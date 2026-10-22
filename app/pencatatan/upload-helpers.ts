// Helper murni (aman dipakai di klien; tanpa import server-only/xlsx).
// Validasi di sini hanya kemudahan pengguna: server (/api/upload) tetap otoritatif.

export type TipeUpload = "PEMASUKAN" | "PENGELUARAN" | "ASET" | "PINDAH_AKUN" | "LIABILITAS";

/** Harus sama dengan MAX_FILE_BYTES di lib/server/upload.ts (dijaga oleh tes). */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const EXTENSIONS = ["csv", "xlsx", "xls"] as const;

/** Header per tipe; harus sama dengan KOLOM di lib/server/parsers.ts (dijaga oleh tes). */
export const UPLOAD_TYPES: { value: TipeUpload; label: string; kolom: string[] }[] = [
  { value: "PEMASUKAN", label: "Pemasukan", kolom: ["Tanggal", "Keterangan", "No Referensi", "Lini Bisnis", "Akun Tujuan", "Mata Uang", "Project", "Total", "Diterima", "Status", "Jumlah Pembayaran", "Catatan"] },
  { value: "PENGELUARAN", label: "Pengeluaran", kolom: ["Tanggal", "Nama", "No Referensi", "Kategori", "Sumber Akun", "Mata Uang", "Project", "Nominal", "Catatan"] },
  { value: "ASET", label: "Aset", kolom: ["Nama Aset", "Kode", "No Seri", "Spesifikasi", "Lokasi", "Supplier", "Harga Beli", "Keterangan", "Tahun Pembelian", "Umur Ekonomis (Tahun)", "Nilai Residu", "Image URL"] },
  { value: "PINDAH_AKUN", label: "Pindah Akun", kolom: ["Tanggal", "Dari Akun", "Mata Uang Asal", "Ke Akun", "Mata Uang Tujuan", "Nominal", "Nominal Tujuan", "Catatan"] },
  { value: "LIABILITAS", label: "Liabilitas", kolom: ["Tanggal", "Nama", "Kategori", "Pihak Pemberi", "No Referensi", "Jatuh Tempo", "Nominal", "Terbayar", "Bunga Persen", "Mata Uang", "Status", "Catatan"] },
];

/** Mengembalikan pesan galat (Indonesia) atau null bila file layak dikirim. */
export function validateFile(file: { name: string; size: number }): string | null {
  const dot = file.name.lastIndexOf(".");
  const ext = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : "";
  if (!(EXTENSIONS as readonly string[]).includes(ext)) return "Format berkas tidak didukung. Gunakan .xlsx, .xls, atau .csv.";
  if (file.size === 0) return "Berkas kosong.";
  if (file.size > MAX_FILE_BYTES) return `Berkas terlalu besar. Maksimum ${MAX_FILE_BYTES / 1024 / 1024} MB.`;
  return null;
}

/** Escape satu sel CSV; awalan = + - @ dinetralkan agar tidak dibaca sebagai rumus di Excel. */
export function csvCell(value: string): string {
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function buildTemplateCsv(type: TipeUpload): string {
  const t = UPLOAD_TYPES.find((x) => x.value === type);
  if (!t) throw new Error("Tipe tidak dikenal.");
  return "﻿" + t.kolom.map(csvCell).join(",") + "\r\n";
}

/** Baris galat/peringatan dari /api/upload. */
export interface BarisPesan { baris: number; pesan: string }

/** Ringkasan tambahan untuk file acuan (Aset/Liabilitas); field bisa tidak ada pada respons lama. */
export interface RingkasanAcuan {
  diperbarui: number; tanpaPerubahan: number; asetDidaftarkan: number; peringatan: BarisPesan[];
}

export const ACUAN_HINT =
  "Berkas ini dipakai sebagai acuan. Baris yang sudah ada tidak dihitung ulang; hanya data non-uang yang diperbarui. Penambahan aset atau hutang yang sebenarnya dicatat lewat berkas Pemasukan dan Pengeluaran.";

export function isAcuanType(type: TipeUpload): boolean {
  return type === "ASET" || type === "LIABILITAS";
}

function isBarisPesanList(v: unknown): v is BarisPesan[] {
  return Array.isArray(v) && v.every((x) => x && typeof x === "object" && typeof (x as BarisPesan).baris === "number" && typeof (x as BarisPesan).pesan === "string");
}

/** Normalisasi respons: field baru yang tidak ada/tidak valid dianggap 0 atau daftar kosong. */
export function normalizeAcuan(body: Record<string, unknown>): RingkasanAcuan {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  return {
    diperbarui: n(body.diperbarui), tanpaPerubahan: n(body.tanpaPerubahan), asetDidaftarkan: n(body.asetDidaftarkan),
    peringatan: isBarisPesanList(body.peringatan) ? body.peringatan : [],
  };
}

/** Kartu angka: "Baru" selalu tampil, lainnya disembunyikan bila 0. */
export function acuanCards(baru: number, a: RingkasanAcuan): { label: string; value: number; tone: "ok" | "info" | "" }[] {
  return [
    { label: "Baru", value: baru, tone: "ok" as const },
    { label: "Diperbarui", value: a.diperbarui, tone: "info" as const },
    { label: "Tanpa perubahan", value: a.tanpaPerubahan, tone: "" as const },
    { label: "Terdaftar sebagai aset", value: a.asetDidaftarkan, tone: "info" as const },
  ].filter((c, i) => i === 0 || c.value > 0);
}

/** Format metadata baris kedua pada tabel riwayat untuk tampilan layar sempit (ponsel). */
export function formatUploadMeta(
  tipe: string,
  waktu: string,
  total: number,
  sukses: number,
  gagal: number
): string {
  const parts = [
    tipe,
    waktu,
    `${sukses.toLocaleString("id-ID")}/${total.toLocaleString("id-ID")} tersimpan`,
  ];
  if (gagal > 0) {
    parts.push(`${gagal.toLocaleString("id-ID")} gagal`);
  }
  return parts.join(" · ");
}

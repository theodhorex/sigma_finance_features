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
  if (!(EXTENSIONS as readonly string[]).includes(ext)) return "Format file tidak didukung. Gunakan .xlsx, .xls, atau .csv.";
  if (file.size === 0) return "File kosong.";
  if (file.size > MAX_FILE_BYTES) return `File terlalu besar. Maksimum ${MAX_FILE_BYTES / 1024 / 1024} MB.`;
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

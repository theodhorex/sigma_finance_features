export type UploadSectionKey = "pemasukan" | "pengeluaran" | "aset" | "pindahAkun" | "liabilitas";

export interface UploadDetailColumn {
  key: string;
  label: string;
  /** Kolom angka/uang diratakan ke kanan. */
  numeric?: boolean;
}

export interface UploadDetailSection {
  key: UploadSectionKey;
  label: string;
  columns: UploadDetailColumn[];
  /** Nilai sel sudah diformat (teks); kosong = "". */
  rows: Record<string, string>[];
  /** Jumlah baris sebenarnya di database; rows dibatasi agar respons tetap ringan. */
  total: number;
}

export interface UploadDetail {
  id: string;
  filename: string;
  type: "PEMASUKAN" | "PENGELUARAN" | "ASET" | "PINDAH_AKUN" | "LIABILITAS";
  status: "PENDING" | "PROCESSED" | "FAILED";
  totalRows: number;
  successRows: number;
  failedRows: number;
  createdAt: string; // ISO
  /** Galat per baris berkas (nomor baris Excel/CSV). */
  errors: { baris: number; pesan: string }[];
  sections: UploadDetailSection[];
}

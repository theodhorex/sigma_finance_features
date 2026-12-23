// Sub-menu Pengaturan: dipakai menu atas Pengaturan dan halaman Pengaturan.
// Urutan dalam kelompok Akuntansi mengikuti alur kerja: akun -> peran -> saldo awal -> aturan pemilah -> pembagian -> aset -> tutup buku.
import type { NamaIkon } from "@/components/ui/Ikon";

export const BAGIAN: readonly { id: string; label: string; ikon: NamaIkon; grup: string; induk?: string; admin?: boolean }[] = [
  { grup: "Unggah Data", id: "impor", label: "Impor Data", ikon: "unggah" },
  { grup: "Unggah Data", id: "templat", label: "Templat & Pemetaan Kolom", ikon: "dokumen" },
  { grup: "Unggah Data", id: "alias", label: "Alias Proyek", ikon: "proyek" },
  { grup: "Perusahaan", id: "laporan", label: "Identitas & Laporan", ikon: "laporan", admin: true },
  { grup: "Perusahaan", id: "company", label: "Lini Bisnis & Rekening", ikon: "bank", admin: true },
  { grup: "Perusahaan", id: "pengguna", label: "Pengguna & Hak Akses", ikon: "review", admin: true },
  { grup: "Akuntansi", id: "akun", label: "Bagan Akun", ikon: "modal", admin: true },
  { grup: "Akuntansi", id: "peran", label: "Peta Peran Akun", ikon: "modal", admin: true },
  { grup: "Akuntansi", id: "saldo-company", label: "Saldo Awal", ikon: "modal", admin: true },
  { grup: "Akuntansi", id: "kamus", label: "Kamus Kategori", ikon: "dokumen", admin: true },
  { grup: "Akuntansi", id: "kata-kunci", label: "Kata Kunci", ikon: "review", admin: true },
  { grup: "Akuntansi", id: "alokasi", label: "Alokasi", ikon: "pengaturan", admin: true },
  { grup: "Akuntansi", id: "aset", label: "Aset & Sewa", ikon: "aset", admin: true },
  { grup: "Akuntansi", id: "hpp", label: "HPP Persediaan", ikon: "aset", admin: true },
  { grup: "Akuntansi", id: "tutup-buku", label: "Tutup Buku", ikon: "gembok", admin: true },
  { grup: "Sistem", id: "cadangan", label: "Cadangkan & Pulihkan", ikon: "dokumen", admin: true },
];

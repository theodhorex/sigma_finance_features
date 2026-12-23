// Ikon garis SVG inline untuk seluruh antarmuka.
//
// Sebelumnya ikon ditulis sebagai emoji/karakter (◈ ☰ ☼ 🔔 ⬆). Emoji dirender
// berbeda-beda antar sistem operasi dan tidak bisa diwarnai, jadi diganti ikon
// SVG yang mewarisi warna teks induknya lewat stroke="currentColor".
// Tidak ada dependency ikon baru — semuanya path tangan di berkas ini.
//
// Modul ini murni presentasional (tanpa hook), jadi aman dipakai baik dari
// komponen server maupun komponen klien.
import type { ReactNode } from "react";

export type NamaIkon =
  | "dashboard"
  | "kalender"
  | "review"
  | "cetak"
  | "reset"
  | "unggah"
  | "unduh"
  | "laporan"
  | "modal"
  | "dokumen"
  | "peringatan"
  | "centang"
  | "chevron"
  | "transaksi"
  | "proyek"
  | "faktur"
  | "pengaturan"
  | "pensil"
  | "sampah"
  | "tambah"
  | "silang"
  | "bank"
  | "urut"
  | "gembok"
  | "kiri"
  | "aset"
  | "sinkron"
  | "hutang"
  | "arsip"
  | "piutang";

const ISI: Record<NamaIkon, ReactNode> = {
  // Empat kotak — sama seperti grid menu di sidebar SIGMA.
  dashboard: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </>
  ),
  kalender: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path d="M7.5 3v4M16.5 3v4M3.5 9h17" />
      <path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" />
    </>
  ),
  // Papan klip dengan tanda centang — transaksi yang perlu ditinjau.
  review: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4.5V3.5A1.5 1.5 0 0 1 10.5 2h3A1.5 1.5 0 0 1 15 3.5v1" />
      <path d="m9.5 13.5 1.75 1.75L15 11.5" />
    </>
  ),
  // Printer — tombol Cetak / PDF.
  cetak: (
    <>
      <path d="M7 9.5V4h10v5.5" />
      <rect x="3.5" y="9.5" width="17" height="7" rx="2" />
      <path d="M7 14h10v6H7z" />
    </>
  ),
  // Tempat sampah — tombol Reset Data.
  reset: (
    <>
      <path d="M4 7h16" />
      <path d="M9.5 7V4.5h5V7" />
      <path d="M6.5 7 7.5 20h9L17.5 7" />
      <path d="M10 10.5v6M14 10.5v6" />
    </>
  ),
  // Panah ke atas menuju garis — area unggah berkas.
  unggah: (
    <>
      <path d="M12 15.5V3.5" />
      <path d="m7 8.5 5-5 5 5" />
      <path d="M4 15.5v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </>
  ),
  // Panah ke bawah menuju garis — tautan ekspor CSV.
  unduh: (
    <>
      <path d="M12 3.5v12" />
      <path d="m7 10.5 5 5 5-5" />
      <path d="M4 15.5v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </>
  ),
  // Diagram batang — panel laporan.
  laporan: (
    <>
      <path d="M4 20h16" />
      <rect x="4.5" y="11" width="4" height="6" rx="1.5" />
      <rect x="10" y="6" width="4" height="11" rx="1.5" />
      <rect x="15.5" y="14" width="4" height="3" rx="1.5" />
    </>
  ),
  // Dompet — panel saldo awal / modal.
  modal: (
    <>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17a2 2 0 0 1 2 2v1.5" />
      <rect x="3.5" y="8.5" width="17" height="10.5" rx="2.5" />
      <path d="M15.5 13.75h3" />
    </>
  ),
  // Berkas — riwayat import.
  dokumen: (
    <>
      <path d="M6.5 3.5h6.5l5 5V20a1 1 0 0 1-1 1h-10.5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" />
      <path d="M13 3.5v5h5" />
    </>
  ),
  // Segitiga peringatan — banner transaksi perlu review.
  peringatan: (
    <>
      <path d="M12 4.5 21 19.5H3z" />
      <path d="M12 10v4" />
      <path d="M12 16.75h.01" />
    </>
  ),
  // Tanda centang — status neraca seimbang.
  centang: <path d="m5 13 4.5 4.5L19 6.5" />,
  // Chevron — penanda "lihat detail".
  chevron: <path d="m9.5 6 6 6-6 6" />,
  // Dua panah berlawanan — transaksi masuk/keluar.
  transaksi: (
    <>
      <path d="M4 8h14" />
      <path d="m14.5 4.5 3.5 3.5-3.5 3.5" />
      <path d="M20 16H6" />
      <path d="m9.5 12.5L6 16l3.5 3.5" />
    </>
  ),
  // Map — daftar proyek.
  proyek: (
    <>
      <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8A1.5 1.5 0 0 1 20.5 10v8A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18z" />
    </>
  ),
  // Struk — faktur pajak.
  faktur: (
    <>
      <path d="M6 3.5h12v17l-2.5-1.5-2 1.5-1.5-1.5-1.5 1.5-2-1.5L6 20.5z" />
      <path d="M9.5 8.5h5M9.5 12h5" />
    </>
  ),
  // Tiga penggeser — pengaturan.
  pengaturan: (
    <>
      <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </>
  ),
  // Pensil — ubah.
  pensil: (
    <>
      <path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  // Tempat sampah — hapus satu baris.
  sampah: (
    <>
      <path d="M4 7h16" />
      <path d="M9.5 7V4.5h5V7" />
      <path d="M6.5 7 7.5 20h9L17.5 7" />
      <path d="M10 10.5v6M14 10.5v6" />
    </>
  ),
  tambah: <path d="M12 5v14M5 12h14" />,
  silang: <path d="m6 6 12 12M18 6 6 18" />,
  // Gedung bank — kas dan bank.
  bank: (
    <>
      <path d="M3.5 9.5 12 4l8.5 5.5" />
      <path d="M5.5 9.5v0M5 19.5h14M6.5 12v5M10.2 12v5M13.8 12v5M17.5 12v5" />
    </>
  ),
  // Dua panah atas-bawah — urutkan kolom.
  urut: (
    <>
      <path d="M8 4v16M4.5 7.5 8 4l3.5 3.5" />
      <path d="M16 20V4M12.5 16.5 16 20l3.5-3.5" />
    </>
  ),
  gembok: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  kiri: <path d="m14.5 6-6 6 6 6" />,
  // Lingkaran dengan panah masuk — hutang / pinjaman.
  hutang: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m9 9 6 6M15 9.5V15H9.5" />
    </>
  ),
  // Dua panah melingkar — sinkron / segarkan data.
  sinkron: (
    <>
      <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" />
      <path d="M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" />
      <path d="M20 20v-4h-4" />
    </>
  ),
  // Lingkaran dengan panah keluar — piutang (kebalikan ikon hutang).
  piutang: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m9 15 6-6M9.5 9H15v5.5" />
    </>
  ),
  // Kotak arsip dengan tutup — Report Archive.
  arsip: (
    <>
      <rect x="3.5" y="4" width="17" height="4.5" rx="1.5" />
      <path d="M5 8.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5M10 12.5h4" />
    </>
  ),
  // Kotak 3D — aset tetap.
  aset: (
    <>
      <path d="M12 3.5 20 8v8l-8 4.5L4 16V8z" />
      <path d="M4 8l8 4.5L20 8M12 12.5v8" />
    </>
  ),
};

export default function Ikon({
  nama,
  className = "h-5 w-5",
}: {
  nama: NamaIkon;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {ISI[nama]}
    </svg>
  );
}

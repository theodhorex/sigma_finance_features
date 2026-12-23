# skrip_laporan

Pembuat berkas untuk tombol **Generate Report** (dipanggil `lib/generate.ts`).

| Berkas | Fungsi |
|---|---|
| `render.py` | Merender dokumen laporan generik (`lib/dokumen-laporan.ts`) ke xlsx / pdf: Laporan Keuangan, Laba Rugi per Lini, Laporan Tahunan |
| `laporan_py.py` | Buku Besar xlsx / pdf, dan pembantu desain |
| `desain_pdf.py` | Desain PDF (kop, font Lexend + Arial, watermark DRAF) |
| `aset/` | Font |

Tidak ada templat Excel dari luar proyek. Nama perusahaan, logo, dan penandatangan dibaca dari Pengaturan; akun dan lini dari database.
Butuh `python3` dengan `openpyxl` dan `reportlab`.

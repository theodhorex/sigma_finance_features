# Data Dummy: Liabilitas (Kewajiban & Hutang)

Folder ini berisi berkas data dummy untuk pengujian fitur **Pencatatan Liabilitas** dan **Neraca Keseimbangan (Balance Sheet)** pada aplikasi SIGMA Finance.

---

## Berkas yang Tersedia

1. **`dummy_liabilitas.xlsx`** — Berkas spreadsheet format Microsoft Excel (`.xlsx`). Siap diunggah langsung melalui antarmuka [Pencatatan Otomatis](/pencatatan).
2. **`dummy_liabilitas.csv`** — Berkas format CSV ber-encoding UTF-8 with BOM (`.csv`).

---

## Struktur Kolom & Format Data

| Nama Kolom | Status | Tipe Data | Keterangan & Aturan Format |
|---|:---:|:---:|---|
| **Tanggal** | Wajib | Tanggal (`DD/MM/YYYY`) | Tanggal timbulnya hutang / pencatatan transaksi |
| **Nama** | Wajib | Teks | Deskripsi hutang, nama pengadaan, atau pinjaman |
| **Kategori** | Opsional | Teks | `Hutang Usaha`, `Hutang Operasional`, `Hutang Bank`, `Hutang Pajak`, `Lainnya` |
| **Pihak Pemberi** | Opsional | Teks | Vendor, bank, supplier, atau kreditor pemberi pinjaman |
| **Jatuh Tempo** | Opsional | Tanggal (`DD/MM/YYYY`) | Batas akhir tanggal pelunasan kewajiban |
| **Nominal** | Wajib | Angka | Total nilai pokok kewajiban (dalam IDR) |
| **Terbayar** | Opsional | Angka | Jumlah cicilan/pembayaran yang telah dilunasi |
| **Sisa** | Opsional | Angka | Sisa pokok hutang aktif yang masuk ke Neraca |
| **Mata Uang** | Opsional | Teks | `IDR` / `USD` (default: `IDR`) |
| **Status** | Opsional | Enum | `LUNAS`, `SEBAGIAN`, `BELUM_LUNAS` |
| **Catatan** | Opsional | Teks | Keterangan termin pembayaran, nomor kontrak/faktur |

---

## Rincian Data Dummy (12 Baris Transaksi)

| No | Tanggal | Nama Kewajiban | Kategori | Kreditor | Jatuh Tempo | Pokok (IDR) | Terbayar (IDR) | Sisa Hutang (IDR) | Status |
|:---:|:---:|---|---|---|:---:|---:|---:|---:|:---:|
| 1 | 10/01/2026 | Hutang Pembelian Komponen SMT & IC STM32 | Hutang Usaha | PT Sentra Komponen Elektronika | 10/03/2026 | 25.000.000 | 25.000.000 | 0 | LUNAS |
| 2 | 05/02/2026 | Pengadaan Bare PCB 4-Layer Ichibot Ultimate | Hutang Usaha | JLCPCB / Fast Turn PCB Ltd | 20/04/2026 | 18.500.000 | 10.000.000 | 8.500.000 | SEBAGIAN |
| 3 | 12/03/2026 | Hutang Filament 3D Print & Resin Engineering | Hutang Usaha | CV Indo 3D Filament | 25/04/2026 | 7.200.000 | 0 | 7.200.000 | BELUM_LUNAS |
| 4 | 20/04/2026 | Pengadaan Baterai LiPo 3S 2200mAh | Hutang Usaha | Toko Baterai Mandiri | 30/05/2026 | 12.000.000 | 6.000.000 | 6.000.000 | SEBAGIAN |
| 5 | 15/05/2026 | Hutang Kemasan & Box Packaging Store | Hutang Usaha | Percetakan Prima Jaya | 15/06/2026 | 5.500.000 | 5.500.000 | 0 | LUNAS |
| 6 | 01/06/2026 | Hutang Sewa Server Cloud AWS & Domain | Hutang Operasional | Amazon Web Services | 15/06/2026 | 3.800.000 | 0 | 3.800.000 | BELUM_LUNAS |
| 7 | 05/07/2026 | Hutang Tagihan Listrik & Internet Workshop | Hutang Operasional | PLN & Indihome Bisnis | 20/07/2026 | 4.250.000 | 4.250.000 | 0 | LUNAS |
| 8 | 18/08/2026 | Jasa Vendor Machining CNC Alumunium | Hutang Operasional | Bengkel Presisi Jaya | 18/09/2026 | 14.000.000 | 7.000.000 | 7.000.000 | SEBAGIAN |
| 9 | 15/01/2026 | Kredit Usaha Rakyat (KUR) Pengembangan Lab | Hutang Bank | Bank Mandiri | 15/01/2028 | 100.000.000 | 35.000.000 | 65.000.000 | SEBAGIAN |
| 10 | 10/06/2026 | Pinjaman Investasi Mesin Pick & Place | Hutang Bank | Bank BCA | 10/06/2029 | 150.000.000 | 20.000.000 | 130.000.000 | SEBAGIAN |
| 11 | 10/09/2026 | PPh 21 & PPh 23 Masa Pajak Terutang | Hutang Pajak | Kantor Pelayanan Pajak (KPP) | 15/10/2026 | 6.450.000 | 0 | 6.450.000 | BELUM_LUNAS |
| 12 | 25/09/2026 | Hutang Garansi & Retur Pelanggan Tokopedia | Lainnya | Ichibot Store Official | 10/10/2026 | 2.100.000 | 2.100.000 | 0 | LUNAS |

### Ringkasan Agregasi:
* **Total Pokok Kewajiban**: Rp 348.800.000
* **Total Sudah Terbayar**: Rp 114.850.000
* **Total Sisa Hutang Aktif**: Rp 233.950.000
* **Status Transaksi**: 4 Lunas, 5 Sebagian, 3 Belum Lunas

---

## Cara Menggunakan

1. Buka halaman **Pencatatan** di aplikasi: `http://localhost:3000/pencatatan`
2. Pada kartu **Liabilitas**, klik atau seret berkas `dummy_liabilitas.xlsx` (atau `dummy_liabilitas.csv`).
3. Klik tombol **Upload & Proses**.
4. Buka halaman **Dashboard** (`/`) untuk melihat Neraca Seimbang, atau halaman **Detail Liabilitas** (`/detail/liabilitas`) untuk memantau status jatuh tempo dan cicilan.

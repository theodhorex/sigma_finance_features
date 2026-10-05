# SIGMA Finance — Sistem Informasi Manajerial & Administrasi Ichibot

Aplikasi web manajemen keuangan internal Ichibot berbasis Next.js. Mengelola pemasukan, pengeluaran, dan aset perusahaan dengan fitur upload file Excel, auto-kategorisasi transaksi, visualisasi grafik, dan generate laporan PDF.

---

## Daftar Isi

- [Tech Stack](#tech-stack)
- [Struktur Database](#struktur-database)
- [Instalasi & Menjalankan](#instalasi--menjalankan)
- [Fitur](#fitur)
- [Struktur Folder](#struktur-folder)
- [API Reference](#api-reference)
- [Format File Excel](#format-file-excel)
- [Auto-Kategorisasi](#auto-kategorisasi)
- [Catatan Penting](#catatan-penting)

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| Framework | Next.js 16 (App Router) |
| Database | MySQL |
| ORM | Prisma 5.11.0 |
| Styling | Tailwind CSS |
| Grafik | Recharts 3 |
| Excel Parser | SheetJS (xlsx 0.18.5) |
| Icons | Lucide React |
| Package Manager | pnpm |

---

## Struktur Database

```
sigma_finance_feature
├── UploadBatch          — Riwayat setiap file yang di-upload
├── Pemasukan            — Data transaksi pemasukan
├── Pengeluaran          — Data transaksi pengeluaran
├── Aset                 — Data aset perusahaan
└── CategorizationRule   — Aturan auto-kategorisasi transaksi
```

### Tabel UploadBatch
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | UUID | Primary key |
| filename | String | Nama file yang di-upload |
| type | Enum | `PEMASUKAN` / `PENGELUARAN` / `ASET` |
| status | Enum | `PENDING` → `PROCESSED` / `FAILED` |
| totalRows | Int | Jumlah baris berhasil diproses |
| createdAt | DateTime | Waktu upload |

### Tabel Pemasukan
| Kolom | Tipe | Keterangan |
|---|---|---|
| tanggal | DateTime | Tanggal transaksi |
| keterangan | String | Deskripsi transaksi |
| liniBisnis | String | Lini bisnis (Store/Robotics/Project) |
| akunTujuan | String | Rekening tujuan |
| mataUang | String | IDR / USD / dll |
| project | String? | Nama project terkait |
| total | Decimal | Total ditagihkan |
| diterima | Decimal | Sudah diterima |
| sisa | Decimal | Belum diterima |
| status | Enum | `LUNAS` / `BELUM_LUNAS` / `SEBAGIAN` |
| jumlahPembayaran | Int | Jumlah termin pembayaran |
| catatan | String? | Catatan tambahan |

### Tabel Pengeluaran
| Kolom | Tipe | Keterangan |
|---|---|---|
| tanggal | DateTime | Tanggal transaksi |
| nama | String | Nama/deskripsi pengeluaran |
| kategori | String | Kategori pengeluaran |
| sumberAkun | String | Rekening sumber |
| mataUang | String | IDR / USD / dll |
| project | String? | Nama project terkait |
| nominal | Decimal | Jumlah pengeluaran |
| catatan | String? | Catatan tambahan |

### Tabel Aset
| Kolom | Tipe | Keterangan |
|---|---|---|
| namaAset | String | Nama aset |
| kode | String? | Kode aset |
| spesifikasi | String? | Spesifikasi teknis |
| lokasi | String? | Lokasi penyimpanan |
| hargaBeli | Decimal | Harga beli awal |
| keterangan | String? | Keterangan tambahan |
| tahunPembelian | DateTime | Tanggal pembelian |
| umurEkonomisThn | Int | Umur ekonomis (tahun) |
| nilaiResidu | Decimal | Nilai sisa setelah habis umur |
| imageUrl | String? | URL foto aset |

> **Depresiasi Aset** dihitung dengan metode Garis Lurus (Straight-Line):
> ```
> depBulanan = (hargaBeli - nilaiResidu) / (umurEkonomisThn × 12)
> nilaiBuku  = max(nilaiResidu, hargaBeli - depBulanan × bulanBerjalan)
> ```

### Tabel CategorizationRule
| Kolom | Tipe | Keterangan |
|---|---|---|
| keyword | String | Kata kunci yang dicari di deskripsi |
| type | Enum | `PEMASUKAN` / `PENGELUARAN` / `ASET` |
| targetValue | String | Nilai kategori yang akan diset |
| priority | Int | Prioritas (lebih tinggi = lebih utama) |
| isActive | Boolean | Rule aktif atau tidak |

---

## Instalasi & Menjalankan

### Prasyarat
- Node.js ≥ 18
- MySQL (lokal atau remote)
- pnpm

### Langkah Setup

**1. Clone dan install dependencies**
```bash
git clone <repo-url>
cd sigma_finance
pnpm install
```

**2. Konfigurasi environment**

Buat file `.env` di root project:
```env
DATABASE_URL="mysql://root:password@localhost:3306/sigma_finance_feature"
```

**3. Setup database**
```bash
# Buat tabel sesuai schema
npx prisma db push

# Generate Prisma Client
npx prisma generate

# (Opsional) Seed rules kategorisasi default
node -e "require('./prisma/seed-rules.ts')"
# atau jalankan script seed manual via node
```

**4. Jalankan dev server**
```bash
pnpm dev
```

Buka [http://localhost:3000](http://localhost:3000)

**5. Build untuk production**
```bash
pnpm run build
pnpm start
```

> ⚠️ **Penting:** Setiap kali mengubah `prisma/schema.prisma`, wajib jalankan:
> ```bash
> npx prisma db push
> npx prisma generate
> # kemudian restart dev server
> ```

---

## Fitur

### 📊 Dashboard (`/`)
- **4 Summary Cards** — Total Pemasukan, Total Pengeluaran, Net (Laba/Rugi), Nilai Buku Aset
  - Klik card untuk masuk ke halaman detail
- **Top Kategori Pengeluaran** — Visualisasi progress bar per kategori bulan ini
- **Grafik Keuangan** — Bar/Line chart pemasukan vs pengeluaran, filter bulan & tahun
- **Riwayat Upload** — Tabel 20 upload terakhir dengan kolom terpisah per tipe
- **Laporan Keuangan** — Tab Laba Rugi & Neraca, filter per entitas (Robotics/Store/Project)
- **Generate PDF** — Laporan Laba Rugi + Neraca siap cetak, buka di tab baru

### 📁 Pencatatan (`/pencatatan`)
- Upload file Excel untuk Pemasukan, Pengeluaran, dan Aset
- Drag & drop atau klik untuk pilih file
- Status upload real-time (Uploading → Success/Error)
- Riwayat upload dengan jumlah baris per tipe

### 📋 Detail Transaksi

**Detail Pemasukan** (`/detail/pemasukan`)
- Filter: Bulan, Tahun, Lini Bisnis, Akun Tujuan, Mata Uang
- Search bar dengan autocomplete (cari berdasarkan keterangan)
- Summary: Total Ditagihkan, Diterima, Sisa, Jumlah Transaksi
- Tabel dengan badge Status (LUNAS/BELUM_LUNAS/SEBAGIAN)
- Pagination 25 baris per halaman

**Detail Pengeluaran** (`/detail/pengeluaran`)
- Filter: Bulan, Tahun, Kategori, Sumber Akun, Mata Uang
- Search bar dengan autocomplete (cari berdasarkan nama transaksi)
- Summary: Total Pengeluaran, Jumlah Transaksi
- Tabel dengan badge Kategori dan Sumber Akun

**Detail Aset** (`/detail/aset`)
- Filter: Tahun Pembelian
- Search bar dengan autocomplete (cari berdasarkan nama aset)
- Summary: Total Aset, Total Harga Beli, Total Nilai Buku
- Tabel dengan progress bar depresiasi per aset

### 🏷️ Rules Kategorisasi (`/rules`)
- Tambah rule keyword → kategori
- Aktif/nonaktifkan rule tanpa hapus
- Filter berdasarkan tipe (Pemasukan/Pengeluaran/Aset)
- Search rule berdasarkan keyword atau kategori tujuan
- **43 rules default** sudah ter-seed dari pola data Ichibot

---

## Struktur Folder

```
sigma_finance/
├── app/
│   ├── page.tsx                    # Dashboard (Server Component)
│   ├── layout.tsx                  # Root layout
│   ├── globals.css                 # Global styles (dark theme)
│   ├── pencatatan/
│   │   └── page.tsx                # Halaman upload file
│   ├── detail/
│   │   ├── pemasukan/page.tsx      # Detail transaksi pemasukan
│   │   ├── pengeluaran/page.tsx    # Detail transaksi pengeluaran
│   │   └── aset/page.tsx           # Detail aset
│   ├── rules/
│   │   └── page.tsx                # Manajemen rules kategorisasi
│   └── api/
│       ├── upload/route.ts         # POST — upload file Excel
│       ├── batches/route.ts        # GET  — riwayat upload
│       ├── dashboard/route.ts      # GET  — agregasi dashboard
│       ├── laporan/route.ts        # GET  — laporan keuangan
│       ├── chart/route.ts          # GET  — data grafik
│       ├── laporan-pdf/route.ts    # GET  — data untuk PDF
│       ├── rules/route.ts          # CRUD — rules kategorisasi
│       └── detail/
│           ├── pemasukan/route.ts  # GET  — detail + suggest pemasukan
│           ├── pengeluaran/route.ts # GET — detail + suggest pengeluaran
│           └── aset/route.ts       # GET  — detail + suggest aset
├── components/
│   ├── AppShell.tsx                # Layout wrapper
│   ├── Sidebar.tsx                 # Navigasi sidebar
│   ├── AppHeader.tsx               # Header dengan dark mode & notifikasi
│   ├── SearchBar.tsx               # Search bar dengan autocomplete
│   ├── FinancialReport.tsx         # Komponen laporan keuangan (tabs)
│   ├── FinancialChart.tsx          # Grafik Bar/Line recharts
│   └── PdfGenerator.tsx            # Generate laporan PDF (HTML print)
├── lib/
│   ├── prisma.ts                   # Prisma client singleton
│   ├── parsers.ts                  # Parser Excel (Pemasukan/Pengeluaran/Aset)
│   └── categorize.ts              # Engine auto-kategorisasi
├── prisma/
│   ├── schema.prisma               # Skema database
│   └── seed-rules.ts               # Script seed rules default
├── next.config.ts
├── tailwind.config.ts
└── .env                            # Konfigurasi database (tidak di-commit)
```

---

## API Reference

### Upload File
```
POST /api/upload
Content-Type: multipart/form-data

Body:
  file  — File Excel (.xlsx)
  type  — "PEMASUKAN" | "PENGELUARAN" | "ASET"

Response:
  { success, batchId, totalRows, appliedRules, message }
```

### Riwayat Upload
```
GET /api/batches

Response:
  { batches: [...] }  // 20 upload terakhir
```

### Dashboard Agregasi
```
GET /api/dashboard?year=2026&month=9

Response:
  { pemasukan, pengeluaran, net, aset, topKategori }
```

### Laporan Keuangan
```
GET /api/laporan?year=2026&month=9&entity=SEMUA

entity: SEMUA | ROBOTICS | STORE | PROJECT

Response:
  { labaRugi, neraca }
```

### Grafik
```
GET /api/chart?mode=monthly&year=2026&month=9
GET /api/chart?mode=yearly&year=2026

Response:
  { data: [{ label, pemasukan, pengeluaran, net }] }
```

### Detail Transaksi
```
GET /api/detail/pemasukan?year=2026&month=9&page=1&limit=25
  &liniBisnis=...&akunTujuan=...&mataUang=...&q=...

GET /api/detail/pengeluaran?year=2026&month=9&page=1&limit=25
  &kategori=...&sumberAkun=...&mataUang=...&q=...

GET /api/detail/aset?year=2026&page=1&limit=25&q=...

// Autocomplete suggestions (tambah &suggest=1&q=...)
GET /api/detail/pemasukan?suggest=1&q=shopee&year=2026&month=9
```

### Rules Kategorisasi
```
GET    /api/rules              — List semua rules
POST   /api/rules              — Tambah rule baru
DELETE /api/rules?id=xxx       — Hapus rule
PATCH  /api/rules              — Toggle isActive { id, isActive }
```

---

## Format File Excel

### Pemasukan
Kolom wajib (nama harus persis sama, case-insensitive):

| Kolom | Contoh |
|---|---|
| Tanggal | `01/10/2026` |
| Keterangan | `Pembayaran Project Alpha` |
| Lini Bisnis | `[Robotics] Shopee ICHIBOT` |
| Akun Tujuan | `Bank BCA 1234567890` |
| Mata Uang | `IDR` |
| Project | `Project Alpha` |
| Total | `5000000` |
| Diterima | `5000000` |
| Sisa | `0` |
| Status | `Lunas` / `Belum Lunas` / `Sebagian` |
| Jumlah Pembayaran | `1` |
| Catatan | _(opsional)_ |

### Pengeluaran

| Kolom | Contoh |
|---|---|
| Tanggal | `01/10/2026` |
| Nama | `Bensin Operasional` |
| Kategori | `Transport & Akomodasi` |
| Sumber Akun | `Gopay (081234567890)` |
| Mata Uang | `IDR` |
| Project | `Project Alpha` |
| Nominal | `160000` |
| Catatan | _(opsional)_ |

### Aset

| Kolom | Contoh |
|---|---|
| Nama Aset | `Laptop Dell XPS` |
| Kode | `AST-001` |
| Spesifikasi | `Intel i7, 16GB RAM` |
| Lokasi | `Kantor Utama` |
| Harga Beli | `15000000` |
| Keterangan | _(opsional)_ |
| Tahun Pembelian | `01/01/2024` |
| Umur Ekonomis (Tahun) | `4` |
| Nilai Residu | `2000000` |
| Image URL | _(opsional)_ |

> **Format tanggal yang didukung:** `DD/MM/YYYY`, `MM/DD/YYYY`, Excel serial number, atau objek Date.
>
> **Format angka yang didukung:** IDR (`1.000.000`), US (`1,234.56`), EU (`1.234,56`), plain (`1000000`), dengan atau tanpa simbol mata uang (`Rp`, `$`, `€`, dll).

---

## Auto-Kategorisasi

Saat upload, jika kolom **Kategori** (pengeluaran) atau **Lini Bisnis** (pemasukan) **kosong**, sistem otomatis mencari kecocokan keyword dari tabel `CategorizationRule`.

**Algoritma matching:**
1. Ambil semua rules aktif untuk tipe file yang di-upload
2. Cek setiap keyword apakah ada di kolom deskripsi/nama (case-insensitive, `LIKE '%keyword%'`)
3. Jika ada lebih dari 1 match → **prioritas tertinggi** menang, lalu **keyword terpanjang** sebagai tiebreaker
4. Jika tidak ada match → kolom dibiarkan kosong

**Kelola rules di:** `/rules`

**Rules default yang ter-seed (43 rules):**
- Pengeluaran: Grab, Gojek, PLN, Listrik, Gaji, Ongkir, JNE, SiCepat, PCB, Arduino, Sewa, Iklan, Meta Ads, dll
- Pemasukan: Shopee, Tokopedia, TikTok, Lazada, Robotics, DP, Pelunasan, Jasa, dll

---

## Catatan Penting

### ⚠️ Setelah Ubah Schema Prisma
```bash
npx prisma db push      # Sync ke database
npx prisma generate     # Regenerate client
# Restart dev server!
```

### ⚠️ Data Dolar yang Sudah Masuk Sebelum Fix Parser
Jika ada baris dengan mata uang USD yang sudah terlanjur ter-upload dan nilainya 0, perlu **upload ulang** file tersebut setelah update terbaru (parser `num()` sudah diperbaiki untuk mengenali simbol `$`).

### 💡 Koneksi Database
Aplikasi menggunakan Prisma singleton di `lib/prisma.ts` untuk mencegah multiple connections di development (hot-reload).

### 💡 Server Component vs Client Component
- `app/page.tsx` (Dashboard) — **Server Component** dengan `force-dynamic`, query Prisma langsung
- Semua komponen dengan `useState`/`useEffect` — **Client Component** dengan `"use client"`
- API routes di `app/api/` — semua **dynamic** (tidak di-cache)

### 💡 Generate Laporan PDF
Menggunakan pendekatan **HTML print** (bukan `@react-pdf/renderer`). Klik "Generate PDF" → buka tab baru dengan HTML siap cetak → browser otomatis buka dialog Print → pilih "Save as PDF".

---

## Lisensi

Internal use only — PT Ichibot Teknologi Indonesia © 2026

# LAPORAN AUDIT TEKNIS: KONDISI KODE SAAT INI VS BRIEF KEBUTUHAN BARU

**Tanggal Pemeriksaan:** 14 Oktober 2026  
**Auditor:** Auditor Teknis Independen  
**Metodologi:** Static Code Analysis, Schema Verification, End-to-End Route & Component Inspection (Read-Only)  
**Dokumen Acuan:** Brief Kebutuhan Baru Product Owner (Poin 1 s.d. 5)  

---

## 0. Ringkasan Checkpoint

| Poin Brief | Keterangan Singkat | Status | Alasan Utama Berdasarkan Bukti Kode |
|---|---|---|---|
| **1. File Upload Utama (Pemasukan, Pengeluaran, Transfer)** | Upload transaksi operasional utama | **Sebagian Ada** | Pemasukan dan Pengeluaran sudah lengkap; fungsionalitas transfer ada di kode dengan nama model/tipe `PINDAH_AKUN`, bukan istilah literal `"Transfer"`, dan belum ada klasifikasi eksplisit antara upload "utama" vs "acuan". |
| **2. File Upload Acuan (Aset & Liabilitas sebagai Saldo Awal)** | Upload besaran awal aset & liabilitas | **Sebagian Ada** | Model dan upload `Aset` serta `Liabilitas` sudah ada, namun konsep "saldo awal" / "opening balance" sama sekali tidak ditemukan di kode dan model Aset hanya mencakup aset tetap fisik, bukan kas/aset lancar. |
| **3. Penamaan Sidebar Aset** | Mengubah nama sidebar menjadi "Total Aset bersih dan Penyusutan" | **Belum Ada** | Label di sidebar navigasi saat ini masih bernilai hardcoded string `"Aset"` (`components/Sidebar.tsx:24`) dan belum diubah. |
| **4. Sidebar Baru (Aset, Liabilitas, Ekuitas) & Kategori Tujuan** | 3 sidebar neraca berisi kategori tujuan & rincian transaksi serta CRUD kategori | **Belum Ada** | Tidak ditemukan entitas master `Kategori Tujuan`, tidak ada 3 sidebar beranak rincian transaksi, rute halaman `Ekuitas` belum ada, dan tidak ada mekanisme CRUD kategori custom oleh user. |
| **5. Pengembangan Aturan Kategorisasi (7 Field)** | Aturan 2-sisi neraca untuk auto-kategorisasi transaksi | **Sebagian Ada** | Dari 7 field yang diminta, hanya 2 field yang sudah ada (`keyword`, `type`), 1 field sebagian ada (`targetValue`), sedangkan 4 field lainnya (kategori neraca, logika perhitungan 2-sisi, kategori terdampak, target terdampak) belum ada sama sekali. |

---

## 1. File Upload Utama: Pemasukan, Pengeluaran, Transfer

### Pemeriksaan Tipe Upload "Transfer"
- **Pencarian Istilah:** Telah dilakukan penelusuran terhadap enum `UploadType`, nama model Prisma, parser spreadsheet, dan antarmuka UI.
- **Hasil:** Istilah literal `"Transfer"` **tidak ditemukan** sebagai nilai enum atau nama model database.
- **Istilah yang Ada di Kode:** Sistem menggunakan istilah **`PINDAH_AKUN`**.
  - Di skema database, enum `UploadType` mendefinisikan nilai `PINDAH_AKUN` ([`prisma/schema.prisma:12-18`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L12-L18)).
  - Model Prisma didefinisikan dengan nama `PindahAkun` dengan komentar penjelasan `// ─── Pindah Akun (Transfer Kas/Bank) ──────────────────────` ([`prisma/schema.prisma:160-181`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L160-L181)).
  - Di antarmuka pengguna halaman upload, kartu upload diberi label `"Pindah Akun (Mutasi Kas)"` ([`app/pencatatan/page.tsx:77-85`](file:///home/theo/Documents/magang/project/sigma_finance/app/pencatatan/page.tsx#L77-L85)).
  - Parser spreadsheet `parsePindahAkun` membaca kolom: `"Tanggal"`, `"Dari Akun"`, `"Mata Uang Asal"`, `"Ke Akun"`, `"Mata Uang Tujuan"`, `"Nominal"`, dan `"Catatan"` ([`lib/parsers.ts:44-52, 281-297`](file:///home/theo/Documents/magang/project/sigma_finance/lib/parsers.ts#L44-L52)).
  - Rute detail dan ekspor data transfer tersedia di `app/detail/pindah-akun/page.tsx:1-430` dan `app/api/detail/pindah-akun/route.ts:1-92`.

### Struktur Upload Pemasukan & Pengeluaran yang Ada Sekarang
- **Endpoint Upload:** `POST /api/upload` ([`app/api/upload/route.ts:21-207`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts#L21-L207)).
  - Menerima `FormData` dengan parameter `file` (format `.xlsx`, `.xls`, `.csv`, maks. 10MB) dan parameter string `type` (`"PEMASUKAN"` | `"PENGELUARAN"` | `"ASET"` | `"PINDAH_AKUN"` | `"LIABILITAS"`).
  - Setiap unggahan membuat 1 baris di tabel `UploadBatch` dengan status awal `PENDING` ([`app/api/upload/route.ts:65-71`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts#L65-L71)).
  - Eksekusi penyimpanan data baris transaksi dibungkus dalam transaksi atomik `prisma.$transaction()` ([`app/api/upload/route.ts:91-99, 114-122`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts#L91-L122)).
- **Struktur Pemasukan:**
  - Model Prisma: `model Pemasukan` ([`prisma/schema.prisma:53-77`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L53-L77)).
  - Field: `id` (String UUID), `tanggal` (DateTime), `keterangan` (Text), `liniBisnis` (String), `akunTujuan` (String), `mataUang` (String default "IDR"), `project` (String nullable), `total` (Decimal), `diterima` (Decimal), `sisa` (Decimal), `status` (Enum `PemasukanStatus`: `LUNAS`, `BELUM_LUNAS`, `SEBAGIAN`), `jumlahPembayaran` (Int default 1), `catatan` (Text nullable), `uploadBatchId` (String relasi), `createdAt` (DateTime).
  - Parser: `parsePemasukan(buffer)` membaca sheet pertama Excel pada kolom `"Tanggal"`, `"Keterangan"`, `"Lini Bisnis"`, `"Akun Tujuan"`, `"Mata Uang"`, `"Project"`, `"Total"`, `"Diterima"`, `"Sisa"`, `"Status"`, `"Jumlah Pembayaran"`, `"Catatan"` ([`lib/parsers.ts:215-230`](file:///home/theo/Documents/magang/project/sigma_finance/lib/parsers.ts#L215-L230)).
- **Struktur Pengeluaran:**
  - Model Prisma: `model Pengeluaran` ([`prisma/schema.prisma:81-101`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L81-L101)).
  - Field: `id` (String UUID), `tanggal` (DateTime), `nama` (String), `kategori` (String), `sumberAkun` (String), `mataUang` (String default "IDR"), `project` (String nullable), `nominal` (Decimal), `catatan` (Text nullable), `uploadBatchId` (String relasi), `createdAt` (DateTime).
  - Parser: `parsePengeluaran(buffer)` membaca sheet pertama Excel pada kolom `"Tanggal"`, `"Nama"`, `"Kategori"`, `"Sumber Akun"`, `"Mata Uang"`, `"Project"`, `"Nominal"`, `"Catatan"` ([`lib/parsers.ts:232-243`](file:///home/theo/Documents/magang/project/sigma_finance/lib/parsers.ts#L232-L243)).
- **Antarmuka Upload:** Ditampilkan dalam 5 kartu upload pada grid halaman pencatatan ([`app/pencatatan/page.tsx:339-350`](file:///home/theo/Documents/magang/project/sigma_finance/app/pencatatan/page.tsx#L339-L350)).

### Status: Sebagian Ada
**Evidence:**
- `prisma/schema.prisma:12-18` (Enum `UploadType`)
- `prisma/schema.prisma:53-101` (Model `Pemasukan` & `Pengeluaran`)
- `prisma/schema.prisma:160-181` (Model `PindahAkun`)
- `lib/parsers.ts:215-243, 281-297` (Parser spreadsheet ketiga tipe)
- `app/api/upload/route.ts:78-151` (Handler upload Pemasukan, Pengeluaran, PindahAkun)
- `app/pencatatan/page.tsx:50-85, 339-350` (Form upload di antarmuka)

---

## 2. File Upload Acuan: Aset & Liabilitas (Saldo Awal)

### Pemeriksaan Keberadaan Model "Liabilitas" di Skema
- **Hasil:** Model `Liabilitas` **ADA** di skema database.
- Definisi model terletak di [`prisma/schema.prisma:191-217`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L191-L217).
- Field model `Liabilitas`: `id` (String UUID), `tanggal` (DateTime), `nama` (String), `kategori` (String), `pihakPemberi` (String nullable), `jatuhTempo` (DateTime nullable), `nominal` (Decimal), `terbayar` (Decimal), `sisa` (Decimal), `mataUang` (String), `status` (Enum `LiabilitasStatus`: `LUNAS`, `BELUM_LUNAS`, `SEBAGIAN`), `catatan` (Text nullable), `uploadBatchId` (String relasi), `createdAt`, `updatedAt`.
- Parser file: `parseLiabilitas(buffer)` membaca kolom `"Tanggal"`, `"Nama"`, `"Kategori"`, `"Pihak Pemberi"` / `"Kreditor"`, `"Jatuh Tempo"`, `"Nominal"`, `"Terbayar"`, `"Sisa"`, `"Mata Uang"`, `"Status"`, `"Catatan"` ([`lib/parsers.ts:54-66, 312-360`](file:///home/theo/Documents/magang/project/sigma_finance/lib/parsers.ts#L54-L66)).
- Endpoint upload: `POST /api/upload` menangani `type === "LIABILITAS"` ([`app/api/upload/route.ts:152-179`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts#L152-L179)).

### Pemeriksaan Struktur Model/Upload "Aset" yang Sudah Ada
- Model Prisma: `model Aset` ([`prisma/schema.prisma:105-128`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L105-L128)).
- Field model: `id` (String UUID), `namaAset` (String), `kode` (String nullable), `spesifikasi` (Text nullable), `lokasi` (String nullable), `hargaBeli` (Decimal), `keterangan` (Text nullable), `tahunPembelian` (DateTime nullable), `umurEkonomisThn` (Int nullable), `nilaiResidu` (Decimal nullable), `imageUrl` (String nullable), `uploadBatchId` (String relasi), `history` (Relasi `AsetHistory[]`), `createdAt`, `updatedAt`.
- Parser file: `parseAset(buffer)` membaca kolom `"Nama Aset"`, `"Kode"`, `"Spesifikasi"`, `"Lokasi"`, `"Harga Beli"`, `"Keterangan"`, `"Tahun Pembelian"`, `"Umur Ekonomis (Tahun)"`, `"Nilai Residu"`, `"Image URL"` ([`lib/parsers.ts:31-42, 245-279`](file:///home/theo/Documents/magang/project/sigma_finance/lib/parsers.ts#L31-L42)).
- Endpoint upload: `POST /api/upload` menangani `type === "ASET"` ([`app/api/upload/route.ts:124-136`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts#L124-L136)).
- Karakteristik Model: Model `Aset` yang ada sekarang secara eksklusif merupakan model **Aset Tetap (Fixed Assets)** yang memiliki perhitungan umur ekonomis dan beban depresiasi bulanan/tahunan menggunakan metode garis lurus ([`lib/depresiasi.ts:1-40`](file:///home/theo/Documents/magang/project/sigma_finance/lib/depresiasi.ts#L1-L40)). Model ini tidak mencakup Kas, Rekening Bank, Piutang, atau aset lancar lainnya.

### Pemeriksaan Konsep "Saldo Awal" / "Opening Balance" di Kode
- **Hasil:** Konsep "saldo awal" / "opening balance" / "besaran awal" **TIDAK DITEMUKAN** di mana pun di dalam seluruh basis kode.
  - Tidak ada nama field, enum, maupun tabel yang merepresentasikan saldo awal di [`prisma/schema.prisma`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma).
  - Tidak ada parameter, kolom, atau variabel `saldoAwal`, `openingBalance`, `besaranAwal`, atau `initialBalance` di API handlers (`app/api/`), parsers (`lib/parsers.ts`), atau komponen UI (`app/`, `components/`).
  - Unggahan file `Aset` dan `Liabilitas` saat ini diposisikan sama persis dengan transaksi biasa, yaitu sebagai catatan inventaris yang dimasukkan ke batch riwayat upload umum ([`app/pencatatan/page.tsx:339-350`](file:///home/theo/Documents/magang/project/sigma_finance/app/pencatatan/page.tsx#L339-L350)). Tidak ada pemisahan konsep peran file sebagai "file upload acuan" vs "file transaksi".

### Status: Sebagian Ada
*Model dan upload data Aset dan Liabilitas sudah tersedia di kode, namun peran fungsionalnya sebagai "file upload acuan besaran awal / saldo awal" belum ada sama sekali.*
**Evidence:**
- `prisma/schema.prisma:105-128` (Model `Aset`)
- `prisma/schema.prisma:191-217` (Model `Liabilitas`)
- `lib/parsers.ts:245-279, 312-360` (Parser Aset dan Liabilitas)
- `app/api/upload/route.ts:124-179` (Upload handler Aset dan Liabilitas)
- Tidak ditemukan field `saldoAwal` / `openingBalance` di seluruh direktori `prisma/`, `app/`, dan `lib/`.

---

## 3. Penamaan Sidebar Aset

### Pemeriksaan Label Sidebar "Aset" di Komponen Frontend
- **Teks Persis yang Ditemukan:** `"Aset"`
- **Lokasi Kode:** Ditemukan pada array konstanta `navItems` di dalam komponen [`components/Sidebar.tsx:24`](file:///home/theo/Documents/magang/project/sigma_finance/components/Sidebar.tsx#L24):
  ```typescript
  { name: "Aset", href: "/detail/aset", icon: Boxes },
  ```
- Komponen [`components/Sidebar.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/components/Sidebar.tsx) me-render array ini secara langsung pada elemen link navigasi ([`components/Sidebar.tsx:45-66`](file:///home/theo/Documents/magang/project/sigma_finance/components/Sidebar.tsx#L45-L66)):
  ```tsx
  <span className="font-medium text-sm">{item.name}</span>
  ```

### Karakteristik Label: Hardcoded vs Dinamis
- Label ini bersifat **hardcoded string** di dalam array konstanta internal file `components/Sidebar.tsx`.
- Nilai label tidak dibaca dari variabel environment, file konfigurasi terpisah, maupun respon API basis data.
- Di kode saat ini, label tersebut **belum berubah** dan masih tertulis `"Aset"` (belum menjadi `"Total Aset bersih dan Penyusutan"`).

### Status: Belum Ada
*Teks pada komponen sidebar saat ini masih `"Aset"`, perubahan nama menjadi "Total Aset bersih dan Penyusutan" belum dilakukan di kode.*
**Evidence:**
- `components/Sidebar.tsx:24` (Definisi string hardcoded `name: "Aset"`)
- `components/Sidebar.tsx:59` (Render teks menu navigasi)

---

## 4. Sidebar Baru (Aset/Liabilitas/Ekuitas) + Kategori Tujuan

### Pemeriksaan Entitas / Tabel "Kategori Tujuan"
- **Hasil:** Entitas / tabel master "Kategori Tujuan" **TIDAK DITEMUKAN** di skema database.
  - Di [`prisma/schema.prisma`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma), kategori transaksi disimpan sebagai string mentah bebas (*unconstrained plain text*) pada baris transaksi masing-masing:
    - Pemasukan: field `liniBisnis` ([`prisma/schema.prisma:57`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L57))
    - Pengeluaran: field `kategori` ([`prisma/schema.prisma:85`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L85))
    - Liabilitas: field `kategori` ([`prisma/schema.prisma:195`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L195))
  - Tidak ada tabel master seperti `KategoriTujuan`, `Akun`, `Account`, atau `ChartOfAccounts` yang menghubungkan kategori ke golongan Neraca (Aset, Liabilitas, Ekuitas).
  - Teks `"Kategori Tujuan"` sempat muncul di antarmuka halaman aturan kategorisasi ([`app/rules/page.tsx:192`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx#L192)), namun teks tersebut hanya label antarmuka untuk field string `targetValue` pada tabel `CategorizationRule` (nilai teks pengganti jika kolom kategori Excel kosong), bukan entitas master kategori.

### Pemeriksaan Struktur Navigasi & Sidebar Saat Ini
Komponen navigasi tunggal aplikasi adalah [`components/Sidebar.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/components/Sidebar.tsx). Daftar lengkap item navigasi yang aktif saat ini ([`components/Sidebar.tsx:19-28`](file:///home/theo/Documents/magang/project/sigma_finance/components/Sidebar.tsx#L19-L28)):
1. **`Dashboard`** (`href: "/"`): Membuka [`app/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/page.tsx), memanggil Prisma secara server-side dan API `/api/dashboard`, `/api/chart`, `/api/laporan`, `/api/batches`.
2. **`Pencatatan`** (`href: "/pencatatan"`): Membuka [`app/pencatatan/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/pencatatan/page.tsx), memanggil `GET /api/batches` dan `POST /api/upload`.
3. **`Pemasukan`** (`href: "/detail/pemasukan"`): Membuka [`app/detail/pemasukan/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/detail/pemasukan/page.tsx), memanggil `GET /api/detail/pemasukan`.
4. **`Pengeluaran`** (`href: "/detail/pengeluaran"`): Membuka [`app/detail/pengeluaran/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/detail/pengeluaran/page.tsx), memanggil `GET /api/detail/pengeluaran`.
5. **`Aset`** (`href: "/detail/aset"`): Membuka [`app/detail/aset/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/detail/aset/page.tsx), memanggil `GET /api/detail/aset`, `PATCH /api/detail/aset`, `GET /api/detail/aset/history`.
6. **`Liabilitas`** (`href: "/detail/liabilitas"`): Membuka [`app/detail/liabilitas/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/detail/liabilitas/page.tsx), memanggil `GET /api/detail/liabilitas`, `POST /api/detail/liabilitas/bayar`, `GET /api/detail/liabilitas/export`.
7. **`Pindah Akun`** (`href: "/detail/pindah-akun"`): Membuka [`app/detail/pindah-akun/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/detail/pindah-akun/page.tsx), memanggil `GET /api/detail/pindah-akun`, `GET /api/detail/pindah-akun/export`.
8. **`Rules Kategori`** (`href: "/rules"`): Membuka [`app/rules/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx), memanggil `GET`, `POST`, `DELETE`, `PATCH` ke `/api/rules`.

- **Kondisi Sidebar Dibanding Brief:**
  - Tidak ada 3 sidebar/menu bertingkat baru bernama `Aset`, `Liabilitas`, dan `Ekuitas` yang mengelompokkan Kategori Tujuan bersarang rincian transaksi (seperti contoh: `Aset -> Kas Berjalan -> [Rincian Transaksi 1, 2]`).
  - Halaman atau rute rincian transaksi khusus **`Ekuitas`** (`/detail/ekuitas`) **sama sekali tidak ada**. Nilai Ekuitas di sistem saat ini hanya berupa kalkulasi angka turunan di laporan neraca ([`app/api/laporan/route.ts:146-147`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/laporan/route.ts#L146-L147): `totalEkuitas = totalAset - totalLiabilitas` dan `modalPemilik = totalEkuitas - labaBersih`).

### Pemeriksaan Mekanisme CRUD Kategori Custom oleh User
- **Hasil:** Mekanisme CRUD master kategori custom oleh user **TIDAK DITEMUKAN**.
  - Tidak ada route handler API (seperti `/api/categories` atau sejenisnya) untuk menambah, mengubah, atau menghapus kategori secara mandiri.
  - Dropdown pilihan kategori pada halaman detail (misalnya filter kategori di `app/detail/pengeluaran/page.tsx`) diisi secara dinamis dengan melakukan query `distinct` terhadap nilai string yang sudah terlanjur tersimpan di database ([`app/api/detail/pengeluaran/route.ts:40`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/detail/pengeluaran/route.ts#L40)).
  - User tidak dapat menambah kategori baru sebelum mengunggah file yang mengandung nama kategori tersebut.

### Status: Belum Ada
*Tidak ada evidence ditemukan untuk tabel master Kategori Tujuan, hierarki sidebar 3 pilar neraca dengan rincian transaksi, rute halaman Ekuitas, maupun form/API CRUD kategori.*
**Evidence:**
- `prisma/schema.prisma:1-219` (Tidak ada model master kategori/ekuitas)
- `components/Sidebar.tsx:19-28` (Daftar 8 menu navigasi flat tanpa struktur bersarang)
- `app/api/laporan/route.ts:146-147` (Ekuitas hanya kalkulasi turunan matematis)

---

## 5. Aturan Kategorisasi — Cek 7 Field Satu per Satu

Pemeriksaan dilakukan terhadap model `CategorizationRule` ([`prisma/schema.prisma:147-158`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L147-L158)), endpoint API [`app/api/rules/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/rules/route.ts), engine logika [`lib/categorize.ts`](file:///home/theo/Documents/magang/project/sigma_finance/lib/categorize.ts), serta antarmuka formulir di [`app/rules/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx).

Definisi model yang ada saat ini di `prisma/schema.prisma:147-158`:
```prisma
model CategorizationRule {
  id          String     @id @default(uuid())
  keyword     String     // kata kunci yang dicari di deskripsi/nama transaksi
  type        UploadType // PEMASUKAN, PENGELUARAN, atau ASET
  targetValue String     // nilai kategori/liniBisnis yang akan diset
  priority    Int        @default(0) // semakin tinggi = semakin diprioritaskan
  isActive    Boolean    @default(true)
  createdAt   DateTime   @default(now())

  @@index([type, isActive])
  @@index([keyword])
}
```

### 5.1 Keyword
- **Status:** **Sudah Ada**
- **Nama Asli di Kode:** `keyword`
- **Tipe Data:** `String`
- **Evidence:**
  - Model Prisma: `keyword String` ([`prisma/schema.prisma:149`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L149))
  - API Handler: `keyword: keyword.trim()` ([`app/api/rules/route.ts:16, 27`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/rules/route.ts#L16))
  - Komponen Form: Input teks `Keyword` ([`app/rules/page.tsx:176-187`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx#L176-L187))
  - Logic Engine: `desc.includes(r.keyword.toLowerCase())` ([`lib/categorize.ts:17`](file:///home/theo/Documents/magang/project/sigma_finance/lib/categorize.ts#L17))

### 5.2 Tipe (Pemasukan/Pengeluaran)
- **Status:** **Sudah Ada** (mencakup Pemasukan dan Pengeluaran, serta mendukung Aset dan Liabilitas)
- **Nama Asli di Kode:** `type`
- **Tipe Data:** `UploadType` (Enum: `PEMASUKAN`, `PENGELUARAN`, `ASET`, `PINDAH_AKUN`, `LIABILITAS`)
- **Evidence:**
  - Model Prisma: `type UploadType` ([`prisma/schema.prisma:150`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L150))
  - API Handler: Validasi `["PEMASUKAN", "PENGELUARAN", "ASET", "LIABILITAS"].includes(type)` ([`app/api/rules/route.ts:21-23`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/rules/route.ts#L21-L23))
  - Komponen Form: Selector tombol tipe file ([`app/rules/page.tsx:151-173`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx#L151-L173))

### 5.3 Kategori Neraca Keseimbangan (Aset, Liabilitas, or Ekuitas)
- **Status:** **Belum Ada**
- **Evidence:**
  - Tidak ada field di model `CategorizationRule` ([`prisma/schema.prisma:147-158`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L147-L158)).
  - Tidak ada penanganan field ini di API ([`app/api/rules/route.ts:13-35`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/rules/route.ts#L13-L35)).
  - Tidak ada input di formulir UI ([`app/rules/page.tsx:150-233`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx#L150-L233)).
  - *Tidak ada evidence ditemukan.*

### 5.4 Kategori Tujuan (Field seperti hutang bank, laba berjalan, Beban Sewa, dll)
- **Status:** **Sebagian Ada**
- **Nama Asli di Kode:** `targetValue`
- **Tipe Data:** `String`
- **Perbandingan dengan Brief:**
  - Di brief: Kategori Tujuan didefinisikan sebagai akun spesifik neraca/laba rugi (seperti hutang bank, laba berjalan, Beban Sewa, dll) yang terhubung ke klasifikasi neraca.
  - Di kode saat ini: Field `targetValue` di antarmuka diberi label `"Kategori Tujuan"` ([`app/rules/page.tsx:191-204`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx#L191-L204)), namun nilainya disimpan sebagai teks string bebas untuk mengisi kolom `kategori` (pengeluaran/liabilitas) atau `liniBisnis` (pemasukan) saat file diunggah. Tidak ada struktur data akun atau relasi ke neraca keseimbangan.
- **Evidence:**
  - Model Prisma: `targetValue String` ([`prisma/schema.prisma:151`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L151))
  - Form UI: Label `"Kategori Tujuan"` ([`app/rules/page.tsx:192`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx#L192))
  - Logic Engine: Pengisian nilai hasil pencocokan `matches[0].targetValue` ([`lib/categorize.ts:23`](file:///home/theo/Documents/magang/project/sigma_finance/lib/categorize.ts#L23))

### 5.5 Logika Perhitungan Sistem (Tidak berpengaruh ke kategori lain, menambah kategori lain, atau mengurang kategori lain)
- **Status:** **Belum Ada**
- **Evidence:**
  - Tidak ada field atau enum logika perhitungan di model `CategorizationRule` ([`prisma/schema.prisma:147-158`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L147-L158)).
  - Engine kategorisasi [`lib/categorize.ts:14-24`](file:///home/theo/Documents/magang/project/sigma_finance/lib/categorize.ts#L14-L24) saat ini hanya melakukan pencocokan string (*string substitution* pada 1 record), tanpa adanya logika akuntansi berpasangan (*double-entry balancing* atau mutasi antar-kategori neraca).
  - Tidak ada penanganan field ini di API maupun antarmuka form.
  - *Tidak ada evidence ditemukan.*

### 5.6 Kategori Neraca Terdampak (Aset, Liabilitas, or Ekuitas)
- **Status:** **Belum Ada**
- **Evidence:**
  - Tidak ada field akun neraca pihak kedua/lawan di `CategorizationRule` ([`prisma/schema.prisma:147-158`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L147-L158)).
  - *Tidak ada evidence ditemukan.*

### 5.7 Kategori Tujuan Terdampak (Kas berjalan, Hutang Bank, laba, dll)
- **Status:** **Belum Ada**
- **Evidence:**
  - Tidak ada field akun tujuan pihak kedua/lawan di `CategorizationRule` ([`prisma/schema.prisma:147-158`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L147-L158)).
  - *Tidak ada evidence ditemukan.*

---

### Tambahan Bagian 5: Field yang Ada Sekarang tapi Tidak Disebut di Brief & Jumlah Baris Data

#### Field yang Ada di `CategorizationRule` Saat Ini tapi Tidak Disebut di Brief:
1. **`id`** (`String` @id @default(uuid())): Identifier unik baris ([`prisma/schema.prisma:148`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L148)).
2. **`priority`** (`Int` @default(0)): Bobot prioritas aturan ([`prisma/schema.prisma:152`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L152)). Jika ada dua keyword yang cocok pada satu deskripsi transaksi, aturan dengan `priority` lebih tinggi yang akan dipakai ([`lib/categorize.ts:21`](file:///home/theo/Documents/magang/project/sigma_finance/lib/categorize.ts#L21), input di [`app/rules/page.tsx:206-219`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx#L206-L219)).
3. **`isActive`** (`Boolean` @default(true)): Status aktif/nonaktif aturan ([`prisma/schema.prisma:153`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L153)). Memungkinkan pengguna menonaktifkan aturan tanpa menghapusnya via tombol toggle ([`app/api/rules/route.ts:50-60`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/rules/route.ts#L50-L60), [`app/rules/page.tsx:119-134`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx#L119-L134)).
4. **`createdAt`** (`DateTime` @default(now())): Waktu pembuatan aturan untuk audit log ([`prisma/schema.prisma:154`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L154)).

#### Jumlah Baris Data yang Sudah Ada di Tabel Ini Sekarang:
- **Jumlah Baris Data:** **43 baris**
- **Metode Verifikasi:** Dihitung langsung dari basis data aktif melalui query non-destruktif `prisma.categorizationRule.count()`.
- **Rincian Data:** Seluruh 43 data berasal dari seeder awal di [`prisma/seed-rules.ts:9-75`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/seed-rules.ts#L9-L75), yang terdiri atas 32 aturan tipe `PENGELUARAN` dan 11 aturan tipe `PEMASUKAN`.

---

## 6. Dampak ke Kode Lain yang Sudah Ada

Berikut adalah daftar file, endpoint, fungsi, dan komponen yang saat ini bergantung langsung pada struktur lama dan akan terpengaruh jika struktur model, aturan kategorisasi, atau sidebar diperbarui:

### 1. Ketergantungan terhadap Model `CategorizationRule` & Engine Kategorisasi
- **`prisma/schema.prisma:147-158`**: Definisi skema model `CategorizationRule`.
- **`prisma/seed-rules.ts:9-88`**: Skrip seeding data default (menggunakan field `keyword`, `type`, `targetValue`, `priority`).
- **`lib/categorize.ts:4-35`**: Interface `Rule`, algoritma pemfilteran `applyRules()`, dan query pengambilan aturan aktif `fetchActiveRules()`.
- **`app/api/rules/route.ts:4-60`**: Endpoint REST API handler (`GET`, `POST`, `DELETE`, `PATCH`).
- **`app/rules/page.tsx:14-22, 52-57, 83-107, 143-233, 270-365`**: State form penambahan rule, validasi, tabel daftar rule, input prioritas, dan filter tabs tipe.
- **`app/api/upload/route.ts:80-87, 103-111, 154-168`**: Logika pengayaan otomatis saat unggah berkas Pemasukan, Pengeluaran, dan Liabilitas yang memanggil `fetchActiveRules` dan `applyRules`.
- **`__tests__/lib/categorize.test.ts:1-60`**: Seluruh pengujian otomatis unit test untuk fungsi kategorisasi.

### 2. Ketergantungan terhadap Model `Aset` (Aset Tetap vs Saldo Awal)
- **`prisma/schema.prisma:105-128`**: Definisi skema model `Aset` (spesifik aset tetap fisik: `hargaBeli`, `tahunPembelian`, `umurEkonomisThn`, `nilaiResidu`).
- **`lib/parsers.ts:31-42, 245-279`**: Interface `AsetRow` dan parser file Excel `parseAset()`.
- **`lib/depresiasi.ts:1-40`**: Mesin kalkulasi penyusutan aset tetap (`hitungPenyusutanAset()`, `hitungSemuaAset()`).
- **`app/api/upload/route.ts:124-136`**: Handler upload berkas bertipe `ASET`.
- **`app/pencatatan/page.tsx:68-76, 384-386`**: Kartu upload Aset dan kolom riwayat batch Aset.
- **`app/page.tsx:94-114, 172-184`**: Query Server Component dashboard untuk menghitung total nilai buku aset per akhir bulan.
- **`app/api/dashboard/route.ts:49-65`**: Agregasi nilai buku aset untuk dashboard API.
- **`app/api/laporan/route.ts:109-121, 169-170`**: Perhitungan Aset Tetap dan Nilai Buku pada Neraca Keuangan.
- **`app/api/laporan-pdf/route.ts:109-121, 169-170`**: Perhitungan Aset pada cetak PDF Neraca Keuangan.
- **`app/api/detail/aset/route.ts:1-55`**: Endpoint API rincian aset terpaginasi beserta saran pencarian.
- **`app/api/detail/aset/history/route.ts:1-30`**: Endpoint riwayat audit aset.
- **`app/detail/aset/page.tsx:1-187`**: Halaman antarmuka detail aset tetap fisik.
- **`components/EditAsetModal.tsx:1-160`**: Modal dialog edit aset.
- **`components/AsetHistoryModal.tsx:1-80`**: Modal dialog riwayat aset.
- **`__tests__/lib/depresiasi.test.ts:1-50`**: Unit test pengujian depresiasi aset.

### 3. Ketergantungan terhadap Model `Liabilitas`
- **`prisma/schema.prisma:191-217`**: Definisi model `Liabilitas`.
- **`lib/parsers.ts:54-66, 312-360`**: Interface `LiabilitasRow` dan parser Excel `parseLiabilitas()`.
- **`app/api/upload/route.ts:152-179`**: Handler upload batch `LIABILITAS`.
- **`app/pencatatan/page.tsx:87-95, 389-391`**: Kartu upload Liabilitas dan riwayat batch.
- **`app/api/laporan/route.ts:123-145, 171-172`**: Query kewajiban aktif pada Neraca.
- **`app/api/laporan-pdf/route.ts:123-145, 171-172`**: Query liabilitas untuk dokumen PDF.
- **`app/api/detail/liabilitas/route.ts:1-120`**: Endpoint detail liabilitas.
- **`app/api/detail/liabilitas/bayar/route.ts:1-75`**: Endpoint pencatatan pembayaran hutang/cicilan.
- **`app/api/detail/liabilitas/export/route.ts:1-85`**: Endpoint ekspor data hutang ke Excel/CSV.
- **`app/detail/liabilitas/page.tsx:1-380`**: Halaman detail liabilitas.
- **`components/BayarLiabilitasModal.tsx:1-120`**: Modal interaktif pembayaran cicilan liabilitas.

### 4. Ketergantungan terhadap Komponen Navigasi Sidebar
- **`components/Sidebar.tsx:19-28`**: Array konstanta `navItems` yang mendefinisikan label menu (termasuk label `"Aset"`).
- **`components/Sidebar.tsx:44-67`**: Render tautan navigasi dan penanda rute aktif (`usePathname()`).
- **`components/AppShell.tsx:1-25`**: Shell wrapper layout utama yang membungkus seluruh halaman aplikasi Next.js.

---

## 7. Pertanyaan yang Tidak Bisa Dijawab dari Kode

Hal-hal krusial berikut ini tidak dapat disimpulkan dari kode yang ada dan membutuhkan konfirmasi/keputusan bisnis langsung dari Product Owner:

1. **Mekanisme File Upload Acuan & Saldo Awal:**
   - Kapan dan seberapa sering file upload acuan (aset dan liabilitas) diunggah: apakah hanya satu kali di awal (*initial cut-off balance*), atau periodik (misal setiap awal tahun buku)?
   - Dari mana besaran saldo awal untuk komponen **Aset Lancar (Kas Berjalan / Kas di Bank)** diperoleh: apakah disediakan file spreadsheet acuan tersendiri untuk saldo awal kas/bank, atau diekstrak dari kolom tertentu di file aset, atau diinput manual melalui antarmuka?
   - Jika pengguna mengunggah file acuan saldo awal baru, bagaimana pengaruhnya terhadap transaksi yang sudah ada di database (saat ini terdapat 71 Pemasukan, 278 Pengeluaran, 269 Aset, dan 12 Liabilitas): apakah saldo awal baru akan mereset baseline perhitungan, atau diakumulasikan?

2. **Bentuk & Perilaku "3 Sidebar Baru" (Aset, Liabilitas, Ekuitas):**
   - Apa wujud visual yang dimaksud dengan "3 Sidebar baru": apakah menu *tree view / collapsible dropdown* di dalam sidebar utama yang sudah ada, atau berupa tab navigasi sekunder di dalam masing-masing halaman, atau sistem multi-sidebar?
   - Bagaimana batasan struktur hierarki Kategori Tujuan: apakah kedalamannya tetap 1 level di bawah pilar neraca (Neraca -> Kategori Tujuan -> Rincian Transaksi), atau mendukung sub-kategori bertingkat tanpa batas (*unlimited nested tree*)?
   - Apa aturan validasi bisnis saat pengguna "mengurangi / menghapus" sebuah Kategori Tujuan: apakah kategori yang sudah memiliki riwayat transaksi boleh dihapus? Jika boleh, ke kategori mana transaksi tersebut dialihkan?

3. **Logika Perhitungan Sistem pada Aturan Kategorisasi:**
   - Pada poin 5 sub 5 ("Logika Perhitungan Sistem: Tidak berpengaruh ke kategori lain, menambah kategori lain, atau mengurang kategori lain"), bagaimana relasi akuntansi pastinya antara transaksi operasional dengan neraca? Misalnya: untuk transaksi pemasukan penjualan robot, apakah otomatis menambah akun Kas Berjalan (Aset) dan menambah Laba Berjalan (Ekuitas)?
   - Kapan logika 2-sisi ini dieksekusi: apakah secara langsung mengubah nilai saat berkas diunggah, atau dihitung secara agregat pada saat runtime pembuatan laporan neraca?
   - Bagaimana penanganan 43 aturan kategorisasi (`CategorizationRule`) yang saat ini sudah berjalan di database: apakah harus dimigrasikan dengan nilai default tertentu, atau direset dan dikonfigurasi ulang secara manual oleh pengguna?

---

## Kesimpulan

Secara keseluruhan, pemenuhan brief kebutuhan baru ini menuntut perubahan berskala **BESAR (Major Overhaul)** pada arsitektur data dan alur kerja aplikasi. Dari 5 poin besar brief yang diperiksa, tidak ada satu pun (0 poin) yang berstatus "Sudah Ada" secara utuh; 2 poin berstatus "Belum Ada" sama sekali (Sidebar Aset/Liabilitas/Ekuitas dengan rincian transaksi & CRUD kategori tujuan, serta perubahan label sidebar aset), dan 3 poin berstatus "Sebagian Ada" (upload transfer yang masih bernama Pindah Akun, model Aset dan Liabilitas yang belum memiliki konsep saldo awal/file acuan, serta aturan kategorisasi yang baru memiliki 2 dari 7 field yang dibutuhkan). Sistem saat ini beroperasi dengan paradigma pencatatan transaksi satu arah berbasis string bebas (*single-entry transaction tracking*), sedangkan brief baru mengarahkan sistem menuju paradigma akuntansi neraca seimbang (*balanced double-entry categorization*) dengan entitas master kategori hierarkis dan penanganan saldo awal.

# AUDIT TEKNIS INDEPENDEN: SIGMA FINANCE

**Tanggal Audit:** 06 Oktober 2026  
**Auditor:** Auditor Teknis Independen (Read-Only Forensic Audit)  
**Metodologi:** Static Code Analysis, Dependency & Manifest Review, Schema & AST Verification, End-to-End Code Inspection  

---

## 1. Executive Overview

Repository `sigma_finance` adalah aplikasi web berbasis Next.js 16 (App Router) yang dirancang untuk internal manajerial dan pembukuan keuangan (khususnya entitas Ichibot). Sistem berfokus pada tiga domain data keuangan: **Pemasukan**, **Pengeluaran**, dan **Aset Tetap**, dengan alur kerja utama berbasis unggah berkas spreadsheet (Excel `.xlsx`/`.xls` dan `.csv`). Data dari berkas diuraikan (parsed) di memori server, diperkaya melalui mesin pencocokan kata kunci otomatis (*rule-based auto-categorization*), lalu disimpan ke basis data relasional MySQL melalui Prisma ORM.

Secara status implementasi, repository ini berada pada fase **Prototype Lanjut / Minimum Viable Product (MVP) Fungsional**. Seluruh fungsionalitas inti transaksi (unggah berkas, auto-kategorisasi, pelaporan Laba Rugi/Neraca, grafik tren bulanan/tahunan, penelusuran dengan *autocomplete*, serta pratinjau cetak PDF berbasis HTML popup) sudah terimplementasi dan dapat dieksekusi. Namun demikian, aplikasi belum siap produksi (*not production-ready*) karena sama sekali tidak memiliki lapisan autentikasi/otorisasi (seluruh halaman dan endpoint API terbuka untuk publik tanpa proteksi), tidak memiliki validasi skema runtime formal (seperti Zod), tidak memiliki automated test suite (0 unit/integration/e2e test), serta memiliki duplikasi logika kalkulasi bisnis dan inkonsistensi konversi valuta asing antarmuka server vs client.

### Evidence
- `package.json` (seluruh definisi dependensi dan skrip)
- `prisma/schema.prisma` (definisi skema basis data 4 model)
- `app/api/upload/route.ts` (implementasi parsing dan penulisan transaksi)
- `app/page.tsx` (implementasi dashboard server component)

---

## 2. Project Identity

| Atribut | Nilai Teramati | Evidence |
|---|---|---|
| **Nama Proyek** | `sigma_finance` (Package), `SIGMA ICHIBOT` (UI Sidebar/Header) | `package.json:2`, `components/Sidebar.tsx:31-33` |
| **Tujuan Proyek** | Sistem Informasi Manajerial & Administrasi Keuangan (Pemasukan, Pengeluaran, Aset, Laporan Keuangan) | `README.md:1`, `components/Sidebar.tsx:64-65` |
| **Target Pengguna** | Tim Internal Manajemen / Keuangan PT Ichibot Teknologi Indonesia | `README.md:444`, `components/AppHeader.tsx:35-37` |
| **Tipe Aplikasi** | Web Application Monolith (Fullstack Next.js App Router) | `app/layout.tsx`, `package.json:14` |
| **Frontend Stack** | React 19.2.8, Next.js 16.3.8, Tailwind CSS v4, Lucide React 1.51.0, Recharts 3.10.1 | `package.json:13-18`, `postcss.config.mjs:2` |
| **Backend Stack** | Next.js Route Handlers (Node.js Runtime), SheetJS (`xlsx` 0.18.5) | `package.json:14,19`, `app/api/` |
| **Database** | MySQL | `prisma/schema.prisma:2` |
| **ORM / Query Layer**| Prisma Client 5.11.0 | `package.json:12,25`, `lib/prisma.ts:1-16` |
| **Package Manager** | pnpm 11.28.4 | `package.json:29` |
| **Autentikasi & Otorisasi** | Tidak ditemukan (0 file auth, 0 session handler, UI menampilkan profil hardcoded) | `components/AppHeader.tsx:35-44` |
| **Deployment Config** | Skrip `postinstall: "prisma generate"`, file `.vercel` diabaikan via `.gitignore` | `package.json:7`, `.gitignore:29` |

### Evidence
- `package.json:1-41`
- `components/Sidebar.tsx:30-36, 63-67`
- `components/AppHeader.tsx:33-47`
- `prisma/schema.prisma:1-8`

---

## 3. Repository Structure

```
sigma_finance/
├── .gitignore               # Konfigurasi pengabaian Git (node_modules, .next, .env*, build, dll)
├── AGENTS.md                # Panduan instruksi agen Next.js internal Turbopack
├── CLAUDE.md                # Tautan referensi instruksi agen (@AGENTS.md)
├── README.md                # Dokumentasi arsitektur, skema DB, API reference, dan cara instalasi
├── eslint.config.mjs        # Konfigurasi ESLint 9 Flat Config dengan eslint-config-next
├── next-env.d.ts            # Tipe TypeScript bawaan Next.js
├── next.config.ts           # Konfigurasi Next.js (remotePatterns untuk api.dicebear.com)
├── package.json             # Manifest dependensi dan skrip proyek
├── pnpm-lock.yaml           # Lockfile dependensi pnpm
├── pnpm-workspace.yaml      # Konfigurasi workspace dan allowBuilds prisma/engines
├── postcss.config.mjs       # Konfigurasi PostCSS untuk @tailwindcss/postcss v4
├── tsconfig.json            # Konfigurasi TypeScript (ES2017 target, path alias @/*)
├── app/                     # Next.js App Router (Halaman, Routing, API, Styles)
│   ├── favicon.ico          # Favicon browser
│   ├── globals.css          # Tailwind CSS root variables dan tema gelap (#0b1016)
│   ├── layout.tsx           # Root HTML layout dengan Geist font
│   ├── page.tsx             # Halaman Dashboard utama (Server Component)
│   ├── pencatatan/          # Halaman unggah berkas spreadsheet
│   │   └── page.tsx         # Upload card Pemasukan, Pengeluaran, Aset & tabel batch
│   ├── rules/               # Halaman manajemen aturan auto-kategorisasi
│   │   └── page.tsx         # Form penambahan, filter, pencarian, dan toggle status rule
│   ├── detail/              # Sub-halaman eksplorasi data mendalam
│   │   ├── pemasukan/       # Rincian transaksi pemasukan dengan filter & konversi USD
│   │   │   └── page.tsx
│   │   ├── pengeluaran/     # Rincian transaksi pengeluaran dengan multi-filter
│   │   │   └── page.tsx
│   │   └── aset/            # Rincian aset tetap dan progres depresiasi
│   │       └── page.tsx
│   └── api/                 # Backend Route Handlers (HTTP REST)
│       ├── upload/route.ts       # POST: Parsing berkas Excel, auto-rule, simpan batch & records
│       ├── batches/route.ts      # GET: Mengambil 20 riwayat batch terakhir dengan total baris
│       ├── dashboard/route.ts    # GET: Agregasi bulanan (Pemasukan, Pengeluaran, Aset, Top Kategori)
│       ├── chart/route.ts        # GET: Agregasi time-series bulanan (harian) & tahunan (bulanan)
│       ├── laporan/route.ts      # GET: Laba Rugi dan Neraca per entitas (Robotics/Store/Project)
│       ├── laporan-pdf/route.ts  # GET: Agregasi khusus penyusunan struktur cetak PDF
│       ├── rules/route.ts        # GET, POST, DELETE, PATCH: CRUD aturan kategorisasi
│       └── detail/
│           ├── pemasukan/route.ts   # GET: Data terpaginasi + saran autocomplete pemasukan
│           ├── pengeluaran/route.ts # GET: Data terpaginasi + saran autocomplete pengeluaran
│           └── aset/route.ts        # GET: Data terpaginasi + saran autocomplete aset tetap
├── components/              # Komponen antarmuka pengguna (React Components)
│   ├── AppHeader.tsx        # Header navigasi atas (judul, notifikasi dummy, profil pengguna)
│   ├── AppShell.tsx         # Pembungkus layout konsisten (Sidebar + AppHeader + Main Container)
│   ├── FinancialChart.tsx   # Grafik Recharts interaktif (Bar/Line chart switcher)
│   ├── FinancialReport.tsx  # Laporan keuangan interaktif bertab (Laba Rugi, Neraca, Ekspor CSV)
│   ├── PdfGenerator.tsx     # Generator cetak PDF via window.open HTML print document
│   ├── SearchBar.tsx        # Input pencarian serbaguna dengan debounce dan dropdown saran
│   └── Sidebar.tsx          # Navigasi samping dengan penanda rute aktif
├── lib/                     # Library utilitas dan engine logika domain
│   ├── categorize.ts        # Algoritma pencocokan kata kunci aturan kategorisasi
│   ├── exchangeRate.ts      # Pengambil kurs valas USD->IDR real-time via API publik eksternal
│   ├── parsers.ts           # Mesin pengurai buffer spreadsheet, pembersihan angka/tanggal
│   └── prisma.ts            # Inisialisasi Prisma Client singleton dengan logging environment
├── prisma/                  # Skema dan basis data
│   ├── schema.prisma        # Definisi sumber data MySQL, generator client, enum, dan model
│   └── seed-rules.ts        # Skrip inisialisasi awal 43 aturan default kategori
└── public/                  # Berkas statis (SVG aset default bawaan create-next-app)
```

### Evidence
- `tree` penelusuran berkas repository
- `tsconfig.json:27` (definisi alias `"@/*": ["./*"]`)

---

## 4. Technology Stack

| Layer | Teknologi | Versi | Tujuan Pemakaian | Evidence |
|---|---|---|---|---|
| **Runtime Environment** | Node.js | v20+ (types `@types/node` v20) | Lingkungan eksekusi server-side Next.js & TypeScript | `package.json:22` |
| **Framework Fullstack** | Next.js | 16.3.8 | Arsitektur App Router, SSR Dashboard, dan Route Handlers | `package.json:14` |
| **UI Library** | React / React DOM | 19.2.8 | Komponen UI reaktif, Client Components, dan Server Components | `package.json:15-16` |
| **Language** | TypeScript | ^5 | Pengetikan statis seluruh basis kode | `package.json:27`, `tsconfig.json:1` |
| **Styling & CSS** | Tailwind CSS / PostCSS | ^4 / ^4 | Utility-first CSS styling melalui `@tailwindcss/postcss` | `package.json:21,26`, `app/globals.css:1` |
| **Database Engine** | MySQL | MySQL 5.7/8.x compatible | Penyimpanan relasional persisten | `prisma/schema.prisma:2` |
| **ORM** | Prisma | 5.11.0 | Pemetaan skema, query builder, migrasi skema | `package.json:12,25`, `prisma/schema.prisma:7` |
| **Spreadsheet Parser** | SheetJS (`xlsx`) | ^0.18.5 | Penguraian buffer file `.xlsx`/`.xls`/`.csv` ke JSON di backend | `package.json:19`, `lib/parsers.ts:1` |
| **Data Visualization** | Recharts | ^3.10.1 | Visualisasi grafik batang (Bar) dan garis (Line) tren keuangan | `package.json:18`, `components/FinancialChart.tsx:16-24` |
| **Iconography** | Lucide React | ^1.51.0 | Simbol/ikon antarmuka dashboard dan tombol | `package.json:13` |
| **PDF Rendering** | `@react-pdf/renderer` | ^4.9.0 | Terinstal di manifest, namun **TIDAK DIGUNAKAN** di kode aktif | `package.json:13`, `components/PdfGenerator.tsx:1-226` |
| **Linter** | ESLint | ^9 (`eslint-config-next` 16.3.8) | Analisis statis kualitas kode | `package.json:23-24`, `eslint.config.mjs:1-18` |

### Evidence
- `package.json:11-28`
- `pnpm-lock.yaml`
- `lib/parsers.ts:1`
- `components/FinancialChart.tsx:16-24`
- `components/PdfGenerator.tsx:1-226`

---

## 5. Feature Inventory

| Fitur | Status | Frontend | Backend | Database | Catatan Kode | Evidence |
|---|---|---|---|---|---|---|
| **Dashboard KPI Summary** | Fully implemented | `app/page.tsx:118-196` | Server Component queries | `Pemasukan`, `Pengeluaran`, `Aset` | Mengkalkulasi Total Pemasukan, Total Pengeluaran, Net, dan Nilai Buku Aset. | `app/page.tsx:65-116` |
| **Top Kategori Pengeluaran** | Fully implemented | `app/page.tsx:198-245` | Server Component `groupBy` | `Pengeluaran` | Menampilkan 5 kategori pengeluaran terbesar dalam format progress bar. | `app/page.tsx:85-92` |
| **Riwayat Batch Upload** | Fully implemented | `app/page.tsx:247-349`, `app/pencatatan/page.tsx:327-440` | `app/api/batches/route.ts:4-25` | `UploadBatch` | Mengambil 8-20 batch terakhir beserta cacah baris per tipe relasi. | `app/api/batches/route.ts:5-13` |
| **Upload File Transaksi & Aset** | Fully implemented | `app/pencatatan/page.tsx:26-224` | `app/api/upload/route.ts:6-112` | `UploadBatch`, `Pemasukan`, `Pengeluaran`, `Aset` | Menerima berkas, membuat record batch PENDING, mem-parse Excel, dan bulk insert via `createMany`. | `app/api/upload/route.ts:28-85` |
| **Auto-Kategorisasi Transaksi** | Fully implemented | `app/rules/page.tsx:1-371` | `lib/categorize.ts:13-33`, `app/api/rules/route.ts:1-58` | `CategorizationRule` | Memetakan kata kunci transaksi kosong ke kategori/lini bisnis secara case-insensitive berprioritas. | `lib/categorize.ts:13-23` |
| **Manajemen Rules Kategorisasi** | Fully implemented | `app/rules/page.tsx:42-94` | `app/api/rules/route.ts:4-57` | `CategorizationRule` | Form tambah rule, hapus rule (`DELETE`), dan toggle aktif/nonaktif (`PATCH`). | `app/api/rules/route.ts:13-57` |
| **Laporan Laba Rugi & Neraca** | Fully implemented | `components/FinancialReport.tsx:142-434` | `app/api/laporan/route.ts:19-154` | `Pemasukan`, `Pengeluaran`, `Aset` | Filter per entitas (Semua, Robotics, Store, Project), kalkulasi nilai buku aset, ekspor CSV. | `app/api/laporan/route.ts:31-153` |
| **Grafik Tren Finansial** | Fully implemented | `components/FinancialChart.tsx:12-218` | `app/api/chart/route.ts:4-74` | `Pemasukan`, `Pengeluaran` | Menampilkan bar/line chart harian (mode bulanan) atau bulanan (mode tahunan). | `app/api/chart/route.ts:11-73` |
| **Eksplorasi Detail Pemasukan** | Fully implemented | `app/detail/pemasukan/page.tsx:27-377` | `app/api/detail/pemasukan/route.ts:4-81` | `Pemasukan` | Penelusuran data terpaginasi (25/hal), filter Lini Bisnis, Akun Tujuan, Mata Uang, dan pencarian teks. | `app/api/detail/pemasukan/route.ts:9-80` |
| **Eksplorasi Detail Pengeluaran** | Fully implemented | `app/detail/pengeluaran/page.tsx:21-282` | `app/api/detail/pengeluaran/route.ts:4-89` | `Pengeluaran` | Penelusuran data terpaginasi (25/hal), filter Kategori, Sumber Akun, Mata Uang, dan pencarian nama. | `app/api/detail/pengeluaran/route.ts:9-88` |
| **Eksplorasi Detail Aset Tetap** | Fully implemented | `app/detail/aset/page.tsx:22-187` | `app/api/detail/aset/route.ts:11-53` | `Aset` | Penelusuran aset terpaginasi (25/hal), filter Tahun Pembelian, pencarian nama, indikator penyusutan. | `app/api/detail/aset/route.ts:20-53` |
| **Autocomplete Search Bar** | Fully implemented | `components/SearchBar.tsx:19-148` | Parameter `suggest=1` pada endpoint detail | `Pemasukan`, `Pengeluaran`, `Aset` | Menghasilkan hingga 8 saran unik berbasis `distinct` query dengan debounce 300ms. | `app/api/detail/pemasukan/route.ts:30-39` |
| **Konversi Valas Real-Time (USD)** | Partially implemented | `app/detail/pemasukan/page.tsx:295-324` | `lib/exchangeRate.ts:1-18`, `app/api/dashboard/route.ts:32`, `app/api/laporan/route.ts:40` | Disimpan apa adanya di DB | Nilai USD dikonversi ke IDR pada `/api/dashboard`, `/api/laporan`, dan `/api/detail/pemasukan`, namun **TIDAK** pada `app/page.tsx`, `app/api/chart/route.ts`, dan `app/api/laporan-pdf/route.ts`. | `app/page.tsx:67-71`, `app/api/chart/route.ts:36-43` |
| **Generate Laporan PDF** | Partially implemented | `components/PdfGenerator.tsx:10-76` | `app/api/laporan-pdf/route.ts:11-55` | `Pemasukan`, `Pengeluaran`, `Aset` | Menghasilkan dokumen HTML via `window.open` dan memicu dialog print browser. `@react-pdf/renderer` tidak digunakan. | `components/PdfGenerator.tsx:16-21` |
| **Autentikasi & Multi-User** | Not found | Hardcoded di `AppHeader.tsx:35-44` | Tidak ada | Tidak ada | Tidak ada tabel `User`, tidak ada session middleware, header profil bersifat statis. | `components/AppHeader.tsx:35-44` |
| **Manajemen Liabilitas / Hutang** | Referenced but missing | `FinancialReport.tsx:36`, `app/api/laporan/route.ts:147` | Array kosong hardcoded `liabilitas: []` | Tidak ada | Struktur neraca menampilkan bagian Liabilitas, namun nilai selalu di-hardcode `0` / array kosong. | `app/api/laporan/route.ts:147-148` |

### Evidence
- `app/page.tsx:65-350`
- `app/pencatatan/page.tsx:26-106`
- `app/api/upload/route.ts:37-85`
- `lib/categorize.ts:13-33`
- `app/api/laporan/route.ts:126-154`
- `components/PdfGenerator.tsx:16-21`

---

## 6. System Architecture

Aplikasi ini mengadopsi pola arsitektur **Monolith Modern Next.js App Router (Fullstack Single-Repository)**. Kode frontend dan backend berada dalam satu proyek, berkomunikasi melalui HTTP REST Route Handlers internal dan pemanggilan langsung Prisma ORM pada Server Components.

```mermaid
flowchart TD
    subgraph ClientBrowser [Browser Client]
        UI_Dash[Dashboard Page /]
        UI_Upload[Pencatatan Page /pencatatan]
        UI_Rules[Rules Page /rules]
        UI_Detail[Detail Pages /detail/*]
        UI_Comp[Komponen: FinancialReport, FinancialChart, PdfGen]
    end

    subgraph NextServer [Next.js Server Runtime]
        RSC[Server Component: app/page.tsx]
        subgraph RouteHandlers [API Route Handlers app/api/*]
            API_Upload[/api/upload]
            API_Batches[/api/batches]
            API_Rules[/api/rules]
            API_Dash[/api/dashboard]
            API_Laporan[/api/laporan]
            API_Pdf[/api/laporan-pdf]
            API_Chart[/api/chart]
            API_Detail[/api/detail/*]
        end
        subgraph LibEngine [Domain Logic Engine]
            Parser[lib/parsers.ts - SheetJS]
            Categorizer[lib/categorize.ts - Keyword Matcher]
            ExRate[lib/exchangeRate.ts - Fetcher]
            PrismaClientInstance[lib/prisma.ts - Singleton]
        end
    end

    subgraph ExternalNetwork [External Services]
        ExRateAPI["api.exchangerate-api.com (HTTP GET)"]
        DicebearAPI["api.dicebear.com (Image CDN)"]
    end

    subgraph DatabaseLayer [Persistence Layer]
        MySQL[(MySQL Database)]
    end

    UI_Dash -. Server-Side Direct Query .-> RSC
    RSC --> PrismaClientInstance

    UI_Upload --> API_Upload
    UI_Upload --> API_Batches
    UI_Rules --> API_Rules
    UI_Comp --> API_Laporan
    UI_Comp --> API_Chart
    UI_Comp --> API_Pdf
    UI_Detail --> API_Detail

    API_Upload --> Parser
    API_Upload --> Categorizer
    Categorizer --> PrismaClientInstance
    API_Upload --> PrismaClientInstance

    API_Dash --> ExRate
    API_Laporan --> ExRate
    API_Detail --> ExRate
    ExRate --> ExRateAPI

    RouteHandlers --> PrismaClientInstance
    PrismaClientInstance --> MySQL
```

### Komponen Arsitektur yang TIDAK Ditemukan
Berdasarkan inspeksi seluruh pohon repositori:
1. **API Gateway Terpisah:** Tidak ada (perutean ditangani internal oleh Next.js App Router).
2. **Service / Repository Abstraction Layer:** Tidak ada. Route Handlers langsung mengeksekusi query Prisma (fat controller pattern).
3. **Message Broker / Asynchronous Queue:** Tidak ada RabbitMQ, Redis, BullMQ, Kafka, atau SQS. Unggah berkas dan pemrosesan ratusan baris dilakukan sinkron langsung dalam siklus hidup permintaan HTTP POST.
4. **Caching Layer Terpusat:** Tidak ada Redis atau Memcached.
5. **Background Workers / Cron Workers:** Tidak ada worker latar belakang terpisah.
6. **Object Storage:** Tidak ada AWS S3, Cloudinary, atau MinIO. Berkas yang diunggah hanya diproses di memori (`Buffer.from(arrayBuffer)`) dan langsung dibuang tanpa disimpan ke disk fisik.

### Evidence
- `lib/prisma.ts:7-14`
- `app/api/upload/route.ts:24-85`
- `next.config.ts:4-10`

---

## 7. Frontend Architecture

### Routing & Halaman
Struktur perutean didefinisikan secara konvensional melalui folder di dalam `app/`:
1. `app/page.tsx` — **Server Component** (`export const dynamic = "force-dynamic"` pada baris 1). Mengakses basis data langsung secara paralel via `Promise.all` untuk merender 4 kartu KPI, Top 5 Kategori, dan Riwayat Batch.
2. `app/pencatatan/page.tsx` — **Client Component** (`"use client"` pada baris 1). Mengelola upload berkas dengan status lokal `IDLE | UPLOADING | SUCCESS | ERROR`.
3. `app/rules/page.tsx` — **Client Component** (`"use client"` pada baris 1). Antarmuka manajemen aturan auto-kategorisasi transaksi.
4. `app/detail/pemasukan/page.tsx` — **Client Component** (`"use client"` pada baris 1). Tabel transaksi pemasukan dengan filter dinamis dan paginasi sisi server.
5. `app/detail/pengeluaran/page.tsx` — **Client Component** (`"use client"` pada baris 1). Tabel transaksi pengeluaran dengan multi-filter dan paginasi.
6. `app/detail/aset/page.tsx` — **Client Component** (`"use client"` pada baris 1). Tabel aset fisik dengan perhitungan persentase penyusutan.

### Komponen Utama
- `components/AppShell.tsx`: Wrapper tata letak yang menggabungkan `Sidebar` dan `AppHeader` dengan skema warna gelap `#0b1016`.
- `components/Sidebar.tsx`: Menampilkan menu navigasi (`/`, `/pencatatan`, `/rules`) dengan deteksi tautan aktif via `usePathname()`.
- `components/AppHeader.tsx`: Menampilkan judul halaman, tombol dark mode (tanpa handler), lonceng notifikasi (angka statis 5), dan avatar eksternal.
- `components/FinancialReport.tsx`: Tab navigasi laporan Laba Rugi dan Neraca untuk 4 entitas (`SEMUA`, `ROBOTICS`, `STORE`, `PROJECT`) dengan fungsi unduh berkas CSV client-side.
- `components/FinancialChart.tsx`: Wrapper visualisasi Recharts yang mendukung peralihan jenis grafik (Bar/Line) dan periode (Bulanan/Tahunan).
- `components/PdfGenerator.tsx`: Utilitas pembangkit dokumen laporan siap cetak via popup HTML dan pemanggilan `window.print()`.
- `components/SearchBar.tsx`: Input penelusuran reusable dengan debounce 300ms dan penangkapan keyboard (Enter/Escape).

### State Management & Data Fetching
- Seluruh manajemen status antarmuka dikelola murni menggunakan built-in React hooks (`useState`, `useEffect`, `useCallback`, `useRef`).
- Tidak ditemukan state manager pihak ketiga seperti Redux, Zustand, Recoil, Jotai, atau MobX.
- Tidak ditemukan query caching library seperti `@tanstack/react-query` atau `swr`. Pengambilan data dilakukan manual via fungsi `fetch()` di dalam `useCallback`.

### Pola Error Handling Frontend
- Error penarikan data ditangani via blok `try...finally` atau `try...catch` lokal.
- Bila API mengembalikan status non-200, komponen umumnya mengosongkan state data dan menampilkan teks fallback statis (misalnya `"Gagal memuat data."` pada `FinancialReport.tsx:283` atau `"Tidak dapat terhubung ke server."` pada `pencatatan/page.tsx:230`).

### Evidence
- `app/page.tsx:1, 55-65`
- `app/pencatatan/page.tsx:1, 19-20, 243, 279`
- `components/FinancialReport.tsx:142-163, 283`
- `components/SearchBar.tsx:19-58`

---

## 8. Backend Architecture

Backend dibangun menggunakan Next.js Route Handlers (`route.ts`) yang berjalan pada Node.js runtime.

```mermaid
sequenceDiagram
    autonumber
    actor Client as Frontend Client
    participant Route as Next.js Route Handler (app/api/*)
    participant Lib as Domain Lib (parsers/categorize/exchangeRate)
    participant Prisma as Prisma Client Singleton (lib/prisma.ts)
    participant DB as MySQL Database

    Client->>Route: HTTP Request (GET / POST / DELETE / PATCH)
    alt Upload Flow (POST /api/upload)
        Route->>Prisma: uploadBatch.create(status: PENDING)
        Prisma->>DB: INSERT INTO UploadBatch
        Route->>Lib: parsePemasukan/Pengeluaran/Aset(buffer)
        Route->>Lib: fetchActiveRules() & applyRules()
        Route->>Prisma: model.createMany(data)
        Prisma->>DB: INSERT INTO Pemasukan/Pengeluaran/Aset (Bulk)
        Route->>Prisma: uploadBatch.update(status: PROCESSED)
        Prisma->>DB: UPDATE UploadBatch
    else Query Flow (GET /api/dashboard, /laporan, /detail/*)
        opt Membutuhkan Konversi Kurs
            Route->>Lib: getExchangeRate("USD", "IDR")
            Lib-->>Route: Nilai Kurs (Cached / Fallback 15500)
        end
        Route->>Prisma: prisma.model.findMany / groupBy / aggregate
        Prisma->>DB: SELECT / GROUP BY / AGGREGATE
        Route-->>Client: JSON Response
    end
```

### Pola Arsitektur Backend
Pola yang diterapkan adalah **Fat Route Handler (Direct Database Access)**. Route handler memproses parsing HTTP request, validasi parameter dasar, kalkulasi bisnis, eksekusi query Prisma, dan penyusunan HTTP response secara terpusat dalam satu berkas fungsi handler tanpa memisahkan ke service class atau repository interface.

### Komponen Backend yang TIDAK Ditemukan
1. **Middleware Global:** Berkas `middleware.ts` atau `middleware.js` tidak ditemukan di root repositori.
2. **Authentication Guards:** Tidak ada pemeriksaan token Bearer, cookie HTTP-only, atau validasi session pada handler API mana pun.
3. **Schema Validation Library:** Tidak ada Zod, Yup, Joi, atau Valibot. Pengecekan input dilakukan manual via logika `if (!keyword || !type)`.
4. **Rate Limiting Mechanism:** Tidak ada pembatasan frekuensi request pada endpoint API mana pun.
5. **Structured Audit Logging:** Tidak ada logger terstruktur seperti Winston, Pino, atau Bunyan. Pencatatan kesalahan hanya mengandalkan `console.error()`.
6. **Database Transaction Block:** Pada alur unggah berkas (`app/api/upload/route.ts`), pembuatan batch, bulk insert transaksi, dan pembaruan status batch dieksekusi secara terpisah tanpa pembungkus transaksi `prisma.$transaction()`.

### Evidence
- `app/api/upload/route.ts:28, 50, 68, 76, 82`
- `app/api/rules/route.ts:18-23`
- `lib/prisma.ts:1-16`

---

## 9. API Inventory

| Method | Endpoint | Tujuan & Fungsionalitas | Auth | Input Parameter | Output Response | Database yang Disentuh | Evidence |
|---|---|---|---|---|---|---|---|
| `POST` | `/api/upload` | Menerima dan memproses berkas spreadsheet transaksi/aset | None | Multipart Form: `file` (File), `type` (`PEMASUKAN` \| `PENGELUARAN` \| `ASET`) | JSON: `{ success, batchId, totalRows, appliedRules, message }` atau `{ error }` (HTTP 400/500) | `UploadBatch` (Create, Update), `CategorizationRule` (Read), `Pemasukan`/`Pengeluaran`/`Aset` (CreateMany) | `app/api/upload/route.ts:6-112` |
| `GET` | `/api/batches` | Menampilkan riwayat unggah berkas | None | None | JSON Array: `[{ id, filename, type, status, totalRows, createdAt, counts }]` | `UploadBatch` (Read via `findMany`, include `_count`) | `app/api/batches/route.ts:4-25` |
| `GET` | `/api/dashboard` | Agregasi metrik kartu dashboard bulanan | None | Query Params: `year` (number), `month` (number 0-indexed) | JSON: `{ period, pemasukan, pengeluaran, net, aset }` | `Pemasukan` (groupBy), `Pengeluaran` (groupBy), `Aset` (findMany) | `app/api/dashboard/route.ts:26-101` |
| `GET` | `/api/chart` | Data time-series untuk visualisasi grafik | None | Query Params: `mode` (`monthly` \| `yearly`), `year` (number), `month` (number) | JSON Array: `[{ label, pemasukan, pengeluaran, net }]` | `Pemasukan` (findMany/aggregate), `Pengeluaran` (findMany/aggregate) | `app/api/chart/route.ts:4-74` |
| `GET` | `/api/laporan` | Data laporan keuangan Laba Rugi & Neraca per entitas | None | Query Params: `year` (number), `month` (number), `entitas` (`SEMUA` \| `ROBOTICS` \| `STORE` \| `PROJECT`) | JSON: `{ period, entitas, labaRugi, neraca }` | `Pemasukan` (groupBy), `Pengeluaran` (groupBy), `Aset` (findMany) | `app/api/laporan/route.ts:19-154` |
| `GET` | `/api/laporan-pdf` | Agregasi data khusus cetak dokumen PDF | None | Query Params: `year` (number), `month` (number) | JSON: `{ period, neraca, labaRugi }` | `Pemasukan` (groupBy), `Pengeluaran` (groupBy), `Aset` (findMany) | `app/api/laporan-pdf/route.ts:11-55` |
| `GET` | `/api/rules` | Mendapatkan seluruh daftar aturan auto-kategorisasi | None | None | JSON Array: `[CategorizationRule]` | `CategorizationRule` (Read via `findMany`) | `app/api/rules/route.ts:5-10` |
| `POST` | `/api/rules` | Membuat aturan auto-kategorisasi baru | None | JSON Body: `{ keyword, type, targetValue, priority }` | JSON: `CategorizationRule` (HTTP 201) atau `{ error }` (HTTP 400/500) | `CategorizationRule` (Create) | `app/api/rules/route.ts:13-38` |
| `DELETE`| `/api/rules` | Menghapus aturan berdasarkan ID | None | Query Param: `id` (string UUID) | JSON: `{ success: true }` atau `{ error }` (HTTP 400) | `CategorizationRule` (Delete) | `app/api/rules/route.ts:41-46` |
| `PATCH` | `/api/rules` | Mengubah status aktif/nonaktif aturan | None | JSON Body: `{ id, isActive }` | JSON: `CategorizationRule` atau `{ error }` (HTTP 400) | `CategorizationRule` (Update) | `app/api/rules/route.ts:49-57` |
| `GET` | `/api/detail/pemasukan` | Data rincian transaksi pemasukan terpaginasi | None | Query Params: `year`, `month`, `page`, `limit`, `liniBisnis`, `akunTujuan`, `mataUang`, `q`, `suggest` | JSON: `{ data, meta, options }` atau `{ suggestions }` jika `suggest=1` | `Pemasukan` (findMany, count, groupBy) | `app/api/detail/pemasukan/route.ts:4-81` |
| `GET` | `/api/detail/pengeluaran`| Data rincian transaksi pengeluaran terpaginasi | None | Query Params: `year`, `month`, `page`, `limit`, `kategori`, `sumberAkun`, `mataUang`, `q`, `suggest` | JSON: `{ data, meta, options }` atau `{ suggestions }` jika `suggest=1` | `Pengeluaran` (findMany, count, aggregate) | `app/api/detail/pengeluaran/route.ts:4-89` |
| `GET` | `/api/detail/aset` | Data rincian aset tetap terpaginasi | None | Query Params: `year`, `page`, `limit`, `q`, `suggest` | JSON: `{ data, meta }` atau `{ suggestions }` jika `suggest=1` | `Aset` (findMany, count) | `app/api/detail/aset/route.ts:11-53` |

### Evidence
- Seluruh berkas `route.ts` di dalam `app/api/`

---

## 10. Database Architecture

Skema basis data dikelola via Prisma ORM dengan target dialek MySQL (`provider = "mysql"`).

```mermaid
erDiagram
    UploadBatch ||--o{ Pemasukan : "memiliki (Cascade Delete)"
    UploadBatch ||--o{ Pengeluaran : "memiliki (Cascade Delete)"
    UploadBatch ||--o{ Aset : "memiliki (Cascade Delete)"

    UploadBatch {
        String id PK "UUID"
        String filename
        UploadType type "ENUM: PEMASUKAN, PENGELUARAN, ASET"
        UploadStatus status "ENUM: PENDING, PROCESSED, FAILED"
        Int totalRows "Default: 0"
        DateTime createdAt "Default: now()"
        DateTime updatedAt
    }

    Pemasukan {
        String id PK "UUID"
        DateTime tanggal
        String keterangan "db.Text"
        String liniBisnis
        String akunTujuan
        String mataUang "Default: IDR"
        String project "Nullable"
        Decimal total "Decimal(18,2)"
        Decimal diterima "Decimal(18,2)"
        Decimal sisa "Decimal(18,2)"
        PemasukanStatus status "ENUM: LUNAS, BELUM_LUNAS, SEBAGIAN"
        Int jumlahPembayaran "Default: 1"
        String catatan "Nullable db.Text"
        String uploadBatchId FK
        DateTime createdAt "Default: now()"
    }

    Pengeluaran {
        String id PK "UUID"
        DateTime tanggal
        String nama
        String kategori
        String sumberAkun
        String mataUang "Default: IDR"
        String project "Nullable"
        Decimal nominal "Decimal(18,2)"
        String catatan "Nullable db.Text"
        String uploadBatchId FK
        DateTime createdAt "Default: now()"
    }

    Aset {
        String id PK "UUID"
        String namaAset
        String kode "Nullable"
        String spesifikasi "Nullable db.Text"
        String lokasi "Nullable"
        Decimal hargaBeli "Decimal(18,2)"
        String keterangan "Nullable db.Text"
        DateTime tahunPembelian
        Int umurEkonomisThn
        Decimal nilaiResidu "Decimal(18,2)"
        String imageUrl "Nullable"
        String uploadBatchId FK
        DateTime createdAt "Default: now()"
    }

    CategorizationRule {
        String id PK "UUID"
        String keyword
        UploadType type "ENUM: PEMASUKAN, PENGELUARAN, ASET"
        String targetValue
        Int priority "Default: 0"
        Boolean isActive "Default: true"
        DateTime createdAt "Default: now()"
    }
```

### Relasi, Constraint, dan Cascade
- Relasi `UploadBatch -> Pemasukan`: 1-to-Many, Foreign Key `uploadBatchId`, `onDelete: Cascade` (`schema.prisma:65`).
- Relasi `UploadBatch -> Pengeluaran`: 1-to-Many, Foreign Key `uploadBatchId`, `onDelete: Cascade` (`schema.prisma:87`).
- Relasi `UploadBatch -> Aset`: 1-to-Many, Foreign Key `uploadBatchId`, `onDelete: Cascade` (`schema.prisma:112`).
- `CategorizationRule` berdiri sendiri tanpa relasi tabel langsung.

### Index Basis Data yang Ditemukan
- `Pemasukan`: `@@index([tanggal])`, `@@index([uploadBatchId])` (`schema.prisma:69-70`).
- `Pengeluaran`: `@@index([tanggal])`, `@@index([kategori])`, `@@index([uploadBatchId])` (`schema.prisma:91-93`).
- `Aset`: `@@index([uploadBatchId])` (`schema.prisma:116`).
- `CategorizationRule`: `@@index([type, isActive])`, `@@index([keyword])` (`schema.prisma:131-132`).

### Karakteristik Arsitektur yang TIDAK Ditemukan
1. **Soft Delete:** Tidak ada kolom `deletedAt` atau penanda status terhapus pada model mana pun. Operasi delete bersifat destruktif permanen (hard delete).
2. **Audit Trail Table:** Tidak ada pencatatan histori siapa yang membuat atau mengubah rekaman transaksi.
3. **Index yang Hilang:**
   - Pada tabel `Aset`, tidak ada index pada `tahunPembelian` padahal sering difilter berdasarkan tahun pada endpoint `/api/detail/aset` (`schema.prisma:116`, `app/api/detail/aset/route.ts:21`).
   - Pada tabel `Pemasukan`, tidak ada index pada `liniBisnis` padahal sering digunakan dalam operasi `groupBy` dan filtering laporan.

### Evidence
- `prisma/schema.prisma:1-133`

---

## 11. Data Model

| Model / Entitas | Tujuan Domain | Produsen Data (Writer) | Konsumen Data (Reader) | Siklus Hidup & Status Enum | Evidence |
|---|---|---|---|---|---|
| **UploadBatch** | Mencatat riwayat dan status setiap proses impor dokumen spreadsheet | `POST /api/upload` | `GET /api/batches`, `app/page.tsx` (Dashboard) | Enum `UploadStatus`: `PENDING` (saat berkas diterima) → beralih menjadi `PROCESSED` (jika sukses) atau `FAILED` (jika parsing/DB gagal). | `prisma/schema.prisma:18-22, 33-45`, `app/api/upload/route.ts:28, 83, 103` |
| **Pemasukan** | Menyimpan setiap baris transaksi penerimaan kas/pendapatan operasional | `POST /api/upload` | `GET /api/dashboard`, `app/page.tsx`, `GET /api/chart`, `GET /api/laporan`, `GET /api/laporan-pdf`, `GET /api/detail/pemasukan` | Enum `PemasukanStatus`: `LUNAS`, `BELUM_LUNAS`, `SEBAGIAN`. Tidak ada transisi status runtime di UI (bersifat statis dari file). | `prisma/schema.prisma:24-28, 49-71`, `lib/parsers.ts:81-86` |
| **Pengeluaran** | Menyimpan transaksi beban operasional, pembelian bahan, dan biaya kantor | `POST /api/upload` | `GET /api/dashboard`, `app/page.tsx`, `GET /api/chart`, `GET /api/laporan`, `GET /api/laporan-pdf`, `GET /api/detail/pengeluaran` | Tidak memiliki status enum. Record bersifat statis setelah di-insert. | `prisma/schema.prisma:75-94` |
| **Aset** | Inventaris barang modal fisik perusahaan yang mengalami penyusutan nilai | `POST /api/upload` | `GET /api/dashboard`, `app/page.tsx`, `GET /api/laporan`, `GET /api/laporan-pdf`, `GET /api/detail/aset` | Tidak memiliki status enum. Umur dan nilai buku dihitung dinamis berdasarkan tanggal pembelian. | `prisma/schema.prisma:98-117` |
| **CategorizationRule** | Kamus kata kunci untuk melengkapi transaksi yang kolom kategorinya kosong | `POST /api/rules`, `prisma/seed-rules.ts` | `POST /api/upload` (via `fetchActiveRules`), `GET /api/rules` | Boolean `isActive` (`true` \| `false`). Transisi via `PATCH /api/rules`. | `prisma/schema.prisma:122-133`, `app/api/rules/route.ts:49-57` |

### Evidence
- `prisma/schema.prisma:12-28, 33-133`
- `app/api/upload/route.ts:28-85`
- `lib/parsers.ts:81-86`

---

## 12. Data Flow

Diagram alir data utama: Proses unggah berkas, pembersihan data, pengayaan kategori otomatis, dan penyajian laporan.

```mermaid
flowchart TD
    A[Pengguna Memilih Berkas Excel/CSV] --> B[Frontend Pencatatan: handleUpload]
    B -->|FormData: file + type| C[Backend Handler: POST /api/upload]
    C --> D[Prisma: Buat UploadBatch status PENDING]
    C --> E[parsers.ts: readRows Buffer Spreadsheet]
    E -->|Filter Blank & Summary Rows| F[parsers.ts: num, parseExcelDate, mapStatus]
    F --> G{Tipe Unggahan?}
    
    G -->|PEMASUKAN| H[fetchActiveRules: Ambil Rules Aktif Pemasukan]
    H --> I[applyRules: Cocokkan Keterangan Kosong ke Lini Bisnis]
    I --> J[Prisma: pemasukan.createMany]

    G -->|PENGELUARAN| K[fetchActiveRules: Ambil Rules Aktif Pengeluaran]
    K --> L[applyRules: Cocokkan Nama Kosong ke Kategori]
    L --> M[Prisma: pengeluaran.createMany]

    G -->|ASET| N[Prisma: aset.createMany]

    J --> O[Prisma: Update UploadBatch PROCESSED]
    M --> O
    N --> O
    O --> P[Return JSON: success=true, totalRows, appliedRules]

    subgraph Pelaporan Dan Visualisasi
        P -. Data Tersimpan .-> DB[(MySQL)]
        DB --> Q[app/api/dashboard & app/page.tsx]
        DB --> R[app/api/laporan]
        DB --> S[app/api/chart]
        DB --> T[app/api/detail/*]
        
        Q -->|Kalkulasi Kurs & Nilai Buku| U[Dashboard KPI & Visualisasi]
        R -->|Kalkulasi Entitas & Nilai Buku| V[Laba Rugi & Neraca Tabular]
        S -->|Agregasi Waktu| W[Grafik Batang/Garis Recharts]
        T -->|Paginasi & Pencarian| X[Tabel Detail Transaksi]
    end
```

### Evidence
- `app/pencatatan/page.tsx:41-89`
- `app/api/upload/route.ts:24-94`
- `lib/parsers.ts:135-228`
- `lib/categorize.ts:13-33`

---

## 13. Major Workflows

### Alur Kerja 1: Unggah dan Pemrosesan Berkas Keuangan
1. Pengguna memilih berkas spreadsheet pada salah satu kartu tipe (`PEMASUKAN`, `PENGELUARAN`, atau `ASET`) di `/pencatatan`.
2. Antarmuka mengubah status kartu menjadi `UPLOADING` dan mengirimkan `FormData` ke `POST /api/upload`.
3. Handler API memvalidasi keberadaan berkas dan keabsahan parameter tipe (`app/api/upload/route.ts:14-22`).
4. Handler membuat rekaman `UploadBatch` di database dengan status `PENDING` (`app/api/upload/route.ts:28-30`).
5. `readRows` di `lib/parsers.ts` membaca sheet pertama, mengabaikan baris kosong, dan mengabaikan baris ringkasan (`TOTAL`, `SUBTOTAL`, `JUMLAH`).
6. Nilai tanggal dikonversi via `validDate(parseExcelDate())` dan angka numerik dibersihkan via `num()`.
7. Jika ada baris dengan kolom kategori/lini bisnis kosong, engine `applyRules()` mencocokkan teks deskripsi dengan aturan aktif (`app/api/upload/route.ts:42-48, 60-66`).
8. Data di-insert ke tabel relasional via `createMany`.
9. `UploadBatch` diupdate menjadi `PROCESSED` beserta jumlah `totalRows`.
10. Antarmuka menerima respons sukses, mereset kartu ke status `SUCCESS`, dan memicu pengambilan ulang riwayat batch `fetchBatches()`.

**Failure Paths yang Ditangani:**
- Parameter berkas kosong atau tipe tidak valid: Mengembalikan HTTP 400 (`app/api/upload/route.ts:15, 19`).
- Format tanggal tidak valid pada baris non-kosong: Dilempar sebagai `Error("Baris X: kolom Y tidak valid...")` (`lib/parsers.ts:173`).
- Kesalahan fatal saat parsing atau database query: Blok `catch` menangkap error, memperbarui status `UploadBatch` menjadi `FAILED`, dan mengembalikan HTTP 500 (`app/api/upload/route.ts:99-111`).
- Kegagalan koneksi jaringan di client: Ditangkap via blok `catch` di `pencatatan/page.tsx:84` dengan pesan `"Tidak dapat terhubung ke server."`.

### Alur Kerja 2: Penambahan dan Penerapan Rule Kategorisasi
1. Pengguna membuka halaman `/rules`, mengisi form: Keyword, Jenis Transaksi, Kategori Tujuan, dan Prioritas.
2. Form disubmit via `POST /api/rules` dengan header `application/json`.
3. Server memvalidasi keberadaan field dan meng-insert ke tabel `CategorizationRule` dengan status default `isActive: true`.
4. Client merefresh daftar aturan melalui `fetchRules()`.
5. Saat pengguna mengunggah berkas transaksi di masa depan, fungsi `fetchActiveRules()` menarik aturan yang aktif, diurutkan berdasarkan `priority DESC, keyword ASC`.
6. Teks baris transaksi dianalisis: aturan dengan skor `priority` tertinggi (dan teks keyword terpanjang sebagai tiebreaker) langsung mengisi kolom yang kosong.

**Failure Paths yang Ditangani:**
- Input kosong pada form: Dicegah di sisi client (`rules/page.tsx:45`) dan ditolak di backend dengan HTTP 400 (`app/api/rules/route.ts:19`).
- Database error saat pembuatan rule: Mengembalikan HTTP 500 `{ error: "Gagal membuat rule." }` (`app/api/rules/route.ts:36`).

### Alur Kerja 3: Penyusunan Laporan Keuangan Laba Rugi dan Neraca
1. Komponen `FinancialReport.tsx` memanggil `GET /api/laporan` dengan parameter `year`, `month`, dan tab `entitas` terpilih (`SEMUA`, `ROBOTICS`, `STORE`, atau `PROJECT`).
2. Server mengambil kurs real-time USD/IDR via `getExchangeRate("USD", "IDR")`.
3. Server mengeksekusi `groupBy` pada `Pemasukan` (berdasarkan `liniBisnis` dan `mataUang`) serta `Pengeluaran` (berdasarkan `kategori` dan `mataUang`).
4. Jika baris transaksi bermata uang USD, nilainya dikalikan kurs konversi.
5. Server menghitung nilai buku aset via rumus penyusutan garis lurus: `calcNilaiBuku()`.
6. Server mengagregasi Laba Bersih (`totalPendapatan - totalBeban`) dan menyusun struktur Neraca.
7. Frontend merender data dalam bentuk tabel rincian atau menyediakan opsi unduh berkas CSV client-side (`FinancialReport.tsx:55-64`).

**Failure Paths yang Ditangani:**
- Kegagalan jaringan atau API eksternal saat mengambil kurs: `getExchangeRate()` menangkap error dan mengembalikan nilai fallback aman `15500` (`lib/exchangeRate.ts:16`).
- Komponen frontend menangani status kegagalan fetch dengan menampilkan teks fallback `"Gagal memuat data."` (`FinancialReport.tsx:283`).

### Evidence
- `app/api/upload/route.ts:6-112`
- `app/pencatatan/page.tsx:41-89`
- `app/rules/page.tsx:42-66`
- `lib/parsers.ts:135-228`
- `app/api/laporan/route.ts:19-154`

---

## 14. Authentication & Authorization

### Status Autentikasi
**TIDAK DITEMUKAN (ABSENT).**

### Analisis & Bukti Kode
1. **Tidak Ada Dependensi Autentikasi:** Dalam `package.json`, tidak ada pustaka autentikasi standar Next.js seperti `next-auth`, `@auth/core`, `@clerk/nextjs`, `@supabase/auth-helpers-nextjs`, `jsonwebtoken`, `jose`, atau `bcrypt`.
2. **Tidak Ada Middleware:** Tidak terdapat berkas `middleware.ts` atau `middleware.js` di root atau di dalam `app/`. Seluruh rute dapat diakses secara anonim.
3. **Seluruh Endpoint API Terbuka:** Seluruh 13 endpoint HTTP (termasuk mutasi data kritis seperti `POST /api/upload`, `POST /api/rules`, `DELETE /api/rules`, dan `PATCH /api/rules`) dapat dipanggil bebas oleh siapa pun di jaringan tanpa token, cookie, atau session check.
4. **Mockup Pengguna Hardcoded:** Komponen header (`components/AppHeader.tsx:35-44`) menampilkan elemen profil statis:
   - Nama: `"Theodore"` (baris 35)
   - Peran/Status: `"EXTERNAL"` (baris 36)
   - Avatar: URL eksternal Dicebear dengan seed Theodore (baris 39)
   - Lonceng notifikasi dengan counter statis `5` (baris 29)

### Evidence
- `package.json:11-28` (ketiadaan auth dependency)
- `components/AppHeader.tsx:28-44`
- `app/api/rules/route.ts:13-57` (endpoint mutasi tanpa proteksi)
- `app/api/upload/route.ts:6-112` (endpoint upload tanpa proteksi)

---

## 15. Business Logic

### 1. Algoritma Auto-Kategorisasi Transaksi
Diimplementasikan pada `lib/categorize.ts:13-23`.
- **Kondisi Trigger:** Hanya berjalan saat baris transaksi memiliki kolom `kategori` (pengeluaran) atau `liniBisnis` (pemasukan) yang kosong atau hanya berupa spasi (`app/api/upload/route.ts:43, 61`).
- **Pencocokan:** Menggunakan `desc.includes(r.keyword.toLowerCase())` (pencarian substring peka huruf kecil).
- **Resolusi Konflik Multi-Match:** Jika lebih dari satu aturan cocok, pemenang ditentukan melalui pengurutan:
  1. `b.priority - a.priority` (Prioritas numerik tertinggi menang).
  2. `b.keyword.length - a.keyword.length` (Kata kunci karakter terpanjang menang jika prioritas sama).

### 2. Rumus Depresiasi / Penyusutan Aset Tetap (Metode Garis Lurus / Straight-Line)
Diimplementasikan secara terduplikasi pada 5 berkas berbeda (`app/page.tsx:27`, `app/api/dashboard/route.ts:10`, `app/api/laporan/route.ts:4`, `app/api/laporan-pdf/route.ts:4`, `app/api/detail/aset/route.ts:4`).
- **Input:** `hargaBeli` ($HB$), `nilaiResidu` ($NR$), `umurEkonomisThn` ($U$), `tahunPembelian` ($TP$), dan tanggal hari ini ($T_{now}$).
- **Kalkulasi:**
  $$\text{umurBulan} = U \times 12$$
  $$\text{bulanBerjalan} = (T_{now}.\text{year} - TP.\text{year}) \times 12 + (T_{now}.\text{month} - TP.\text{month})$$
  $$\text{depBulanan} = \frac{HB - NR}{\text{umurBulan}}$$
  $$\text{nilaiBuku} = \max(NR, HB - \text{depBulanan} \times \min(\text{bulanBerjalan}, \text{umurBulan}))$$
- **Aturan Batas:** Nilai buku tidak pernah turun di bawah `nilaiResidu`.

### 3. Pembersihan & Penguraian Angka Multi-Format
Diimplementasikan pada `lib/parsers.ts:93-131` (`num(v)`):
- Menghapus simbol valuta: regex `/[Rp$€£¥₹\s]/g`.
- Format Titik Berganda (IDR): `"1.000.000"` $\rightarrow$ menghapus seluruh tanda titik $\rightarrow$ `1000000`.
- Format Campuran (US vs EU):
  - Jika posisi koma sebelum titik (`"1,234.56"`): hapus koma $\rightarrow$ `1234.56` (US).
  - Jika posisi titik sebelum koma (`"1.234,56"`): hapus titik, ubah koma jadi titik $\rightarrow$ `1234.56` (EU).
- Koma Tunggal: jika setelah koma $\le 2$ digit diartikan desimal (`1234,56` $\rightarrow$ `1234.56`), jika $> 2$ digit diartikan separator ribuan (`1,000` $\rightarrow$ `1000`).

### 4. Konversi Valuta Asing Real-Time
Diimplementasikan pada `lib/exchangeRate.ts:1-18`.
- Mengambil nilai tukar mata uang USD ke IDR dari API pihak ketiga.
- Di-cache selama 3600 detik (1 jam) melalui Next.js fetch cache `{ next: { revalidate: 3600 } }`.
- Digunakan saat menghitung total nominal transaksi bermata uang `"USD"` pada endpoint dashboard, laporan, dan detail pemasukan.

### 5. Penapisan Baris Sampah & Baris Rekapitulasi
Diimplementasikan pada `lib/parsers.ts:136-170`:
- Mengabaikan baris kosong total (`isBlankRow`).
- Mengabaikan baris yang seluruh kolom kuncinya kosong (`keyColumns.every(...)`).
- Mengabaikan baris rekapitulasi ringkasan spreadsheet via regex:
  `/^\s*(grand\s*)?(sub\s*)?(total|jumlah)\s*:?\s*$/i`.

### Evidence
- `lib/categorize.ts:13-23`
- `app/api/dashboard/route.ts:10-24`
- `lib/parsers.ts:93-131, 159-169`
- `lib/exchangeRate.ts:1-18`

---

## 16. External Services

| Service / Dependency | Peran & Integrasi | Protokol / Konfigurasi | Ketergantungan Kegagalan | Evidence |
|---|---|---|---|---|
| **MySQL Server** | Basis data utama relasional | TCP connection via `DATABASE_URL` (Prisma) | Kritis: Aplikasi tidak dapat berjalan tanpa database | `prisma/schema.prisma:2-3` |
| **ExchangeRate-API** (`api.exchangerate-api.com`) | Penyedia kurs valuta asing USD ke IDR real-time | HTTP GET REST publik | Rendah: Terdapat fallback lokal statis `15500` jika request gagal | `lib/exchangeRate.ts:6, 16` |
| **Dicebear Avatars API** (`api.dicebear.com`) | Penyedia gambar avatar statis di header antarmuka | HTTPS Image Request via Next.js `Image` | Rendah: Hanya elemen kosmetik antarmuka pengguna | `next.config.ts:7`, `components/AppHeader.tsx:39` |

### Layanan Eksternal yang TIDAK Ditemukan
Berdasarkan inspeksi dependensi dan kode sumber:
- **Payment Gateway:** Tidak ada (Midtrans, Xendit, Stripe, Doku).
- **Email Service:** Tidak ada (Nodemailer, SendGrid, Resend, Postmark).
- **Cloud Object Storage:** Tidak ada (AWS S3, Google Cloud Storage, Cloudinary).
- **Analytics & Error Tracking:** Tidak ada (Google Analytics, Sentry, Mixpanel, PostHog).
- **AI / LLM Services:** Tidak ada integrasi OpenAI, Anthropic, Google Gemini API di dalam kode aplikasi runtime.
- **Background Worker / Queue Service:** Tidak ada (Upstash, Inngest, Celery).

### Evidence
- `package.json:11-28`
- `lib/exchangeRate.ts:6-16`
- `next.config.ts:4-10`

---

## 17. Configuration

### Environment Variables
Berdasarkan pembacaan kode sumber:
1. `DATABASE_URL`: Wajib. Digunakan oleh Prisma Client untuk koneksi basis data MySQL (`prisma/schema.prisma:3`).
2. `NODE_ENV`: Bawaan Node.js / Next.js. Digunakan di `lib/prisma.ts:11, 16` untuk mengatur level logging Prisma (`query, error, warn` pada development, `error` pada production).

*Catatan Kepatuhan:* Nilai rahasia di dalam `.env` tidak dibaca maupun dicetak dalam laporan ini sesuai aturan audit.

### Berkas Konfigurasi yang Ada di Repositori
- `next.config.ts`: Konfigurasi host gambar eksternal `api.dicebear.com`.
- `tsconfig.json`: Konfigurasi compiler TypeScript dengan compiler target `ES2017` dan module resolution `bundler`.
- `postcss.config.mjs`: Konfigurasi plugin PostCSS untuk Tailwind CSS v4.
- `eslint.config.mjs`: Konfigurasi ESLint 9 Flat Config dengan pengabaian folder `.next`, `out`, `build`.
- `pnpm-workspace.yaml`: Konfigurasi approval build script untuk Prisma client dan engines.
- `.gitignore`: Mengabaikan berkas build, dependensi, log, dan berkas environment `.env*`.

### Inkonsistensi Pola Konfigurasi
1. **Konfigurasi Build Scripts pnpm:** File `package.json` memiliki field `"pnpm": { "onlyBuiltDependencies": [...] }` (baris 30-37), namun pada saat menjalankan pnpm muncul peringatan bahwa pnpm mengabaikan field tersebut dan menuntut konfigurasi di `pnpm-workspace.yaml`. Di saat yang sama, `pnpm-workspace.yaml` berisi konfigurasi `allowBuilds` dengan placeholder `"set this to true or false"` (baris 2-4) yang belum diset secara definitif.

### Evidence
- `prisma/schema.prisma:3`
- `lib/prisma.ts:11, 16`
- `package.json:30-37`
- `pnpm-workspace.yaml:1-6`

---

## 18. Testing

### Status Testing
**TIDAK DITEMUKAN PENGUJIAN OTOMATIS (0% TEST COVERAGE).**

### Bukti Konkret
1. **Tidak Ada File Pengujian:** Penelusuran menyeluruh berkas `*.test.ts`, `*.test.tsx`, `*.spec.ts`, `*.spec.tsx` di seluruh repositori menghasilkan 0 berkas.
2. **Tidak Ada Test Runner / Test Library:** Tidak ditemukan `jest`, `vitest`, `@testing-library/react`, `playwright`, `cypress`, atau `supertest` di dalam `devDependencies` atau `dependencies` pada `package.json`.
3. **Skrip Test Manifest:** Tidak terdapat skrip `"test"` di dalam blok `"scripts"` pada `package.json:5-10`.

### Skenario Kritis yang Tidak Terlindungi Pengujian
- **Penguraian Berkas Spreadsheet Excel (`lib/parsers.ts`):** Fungsi kompleks pembersihan tanggal, parsing numerik berbagai format valuta (IDR, USD, EU), dan penapisan baris TOTAL tidak memiliki unit test otomatis untuk mencegah regresi saat format berkas berubah.
- **Engine Auto-Kategorisasi (`lib/categorize.ts`):** Tidak ada pengujian logika tiebreaker prioritas dan panjang string keyword saat terjadi tabrakan aturan.
- **Kalkulasi Nilai Buku Aset Tetap:** Rumus depresiasi garis lurus yang diduplikasi di 5 tempat tidak memiliki unit test untuk menguji kasus batas (misalnya: aset yang sudah melewati umur ekonomisnya, atau aset yang dibeli di bulan berjalan).
- **Integritas Konversi Valas:** Tidak ada pengujian untuk memastikan konsistensi konversi USD ketika API kurs eksternal mengalami timeout atau down.

### Evidence
- `package.json:5-10, 21-28`
- Hasil scan berkas test: 0 file ditemukan.

---

## 19. Technical Debt

| No | Issue | Lokasi Kode | Bukti File & Baris | Dampak | Status |
|---|---|---|---|---|---|
| 1 | **Duplikasi Logika Depresiasi Aset** | Tersebar di 5 berkas berbeda | `app/page.tsx:27-41`<br>`app/api/dashboard/route.ts:10-24`<br>`app/api/laporan/route.ts:4-17`<br>`app/api/laporan-pdf/route.ts:4-9`<br>`app/api/detail/aset/route.ts:4-9` | Fungsi `calcNilaiBuku` ditulis ulang 5 kali dengan variasi kecil (misal: di beberapa file nama variabel dipersingkat). Jika formula diubah, berisiko besar terjadi inkonsistensi kalkulasi antar halaman. | Open |
| 2 | **Fat Route Handler / No Service Layer** | Seluruh API handler | `app/api/upload/route.ts:6-112`<br>`app/api/laporan/route.ts:19-154`<br>`app/api/dashboard/route.ts:26-101` | Logika kalkulasi finansial, agregasi, pemetaan data, dan query ORM bercampur langsung di file HTTP controller. Menyulitkan unit testing dan pemeliharaan kode. | Open |
| 3 | **Operasi Database Non-Transaksional pada Upload** | Handler Upload | `app/api/upload/route.ts:28-85` | Pembuatan `UploadBatch`, pemrosesan `createMany`, dan pembaruan status batch tidak dibungkus `prisma.$transaction()`. Jika server crash di tengah insert ratusan baris, batch akan tertinggal dalam status PENDING dengan data parsial. | Open |
| 4 | **In-Memory File Processing Tanpa Batas Ukuran** | Handler Upload | `app/api/upload/route.ts:24-25` | File di-buffer sepenuhnya ke RAM via `Buffer.from(await file.arrayBuffer())`. Tidak ada validasi batas maksimum ukuran berkas (misal: 10MB). Unggahan file spreadsheet sangat besar dapat menyebabkan kehabisan memori server (*Out-Of-Memory error*). | Open |
| 5 | **Dependensi Mati Terinstal (`@react-pdf/renderer`)** | Manifest dependensi | `package.json:13`, `components/PdfGenerator.tsx:1-226` | Pustaka besar `@react-pdf/renderer` v4.9.0 terpasang di `node_modules`, memperberat ukuran instalasi, namun generator PDF di antarmuka sepenuhnya menggunakan template HTML string sederhana via `window.open()`. | Open |
| 6 | **Magic String Filter Substring Entitas** | Handler Laporan | `app/api/laporan/route.ts:33-37` | Filter entitas bisnis (`ROBOTICS`, `STORE`, `PROJECT`) dilakukan dengan mencocokkan substring case-insensitive pada nama lini bisnis (`liniBisnis: { contains: "Robotics" }`). Sangat rapuh jika ada penamaan transaksi baru yang tidak memuat kata tersebut secara persis. | Open |

### Evidence
- `app/page.tsx:27-41`
- `app/api/dashboard/route.ts:10-24`
- `app/api/upload/route.ts:24-25, 28-85`
- `package.json:13`
- `app/api/laporan/route.ts:33-37`

---

## 20. Inconsistencies & Gaps

### 1. Inkonsistensi Konversi USD: Dashboard Server Component vs API Dashboard
- **Kode:** Di `app/page.tsx:67-71, 102`, total pemasukan dihitung langsung via Prisma aggregate: `Number(pemasukanAgg._sum.diterima ?? 0)`. Kolom `mataUang` **diabaikan**, sehingga nominal USD ditambahkan langsung 1:1 terhadap IDR!
- **Kontras:** Di `app/api/dashboard/route.ts:32, 68-73`, total pemasukan dikelompokkan berdasarkan `mataUang` dan baris USD dikalikan dengan `usdRate`.
- **Dampak:** Kartu KPI Total Pemasukan di halaman depan (`/`) akan menampilkan angka yang berbeda secara signifikan dibandingkan jika metrik ditarik dari `/api/dashboard` saat ada transaksi berdenominasi Dolar.

### 2. Inkonsistensi Konversi USD pada Laporan PDF dan Grafik
- Endpoint `/api/laporan/route.ts:40, 48` menerapkan konversi USD ke IDR.
- Namun endpoint `/api/laporan-pdf/route.ts:23-30` dan `/api/chart/route.ts:18, 38, 65-70` melakukan agregasi langsung tanpa konversi USD. Laporan cetak PDF dan grafik tren bulanan akan menghasilkan angka yang berbeda dari laporan tab di antarmuka web.

### 3. Inkonsistensi Dokumentasi README vs Implementasi Nyata
- **README mengklaim ada field `jumlahPembayaran: Int` pada tabel Pemasukan:** Faktanya ada di skema (`schema.prisma:61`), namun di form antarmuka detail transaksi tidak ada kolom tampilan khusus untuk itu (`app/detail/pemasukan/page.tsx:275`).
- **README mencantumkan role sistem dan otentikasi internal:** Faktanya seluruh aplikasi terbuka tanpa lapisan login atau hak akses pengguna sama sekali.
- **Komponen AppHeader menampilkan status:** Theodore dengan badge `EXTERNAL` (`components/AppHeader.tsx:36`), sementara README menyatakan sistem untuk internal PT Ichibot.

### 4. Ekspor CSV Liabilitas Selalu Kosong
- Tab Neraca di antarmuka menampilkan baris "Total Liabilitas", namun backend mengembalikan array kosong statis `liabilitas: []` dan `totalLiabilitas: 0` (`app/api/laporan/route.ts:147-148`). Fitur pencatatan hutang/liabilitas tidak ada di basis data.

### Evidence
- `app/page.tsx:67-71` vs `app/api/dashboard/route.ts:68-73`
- `app/api/laporan-pdf/route.ts:23-30` vs `app/api/laporan/route.ts:40-90`
- `components/AppHeader.tsx:35-37`
- `app/api/laporan/route.ts:147-148`

---

## 21. Dead / Unused / Suspicious Code

| Berkas / Kode | Status Penggunaan | Analisis Investigasi Repositori | Evidence |
|---|---|---|---|
| **Dependensi `@react-pdf/renderer`** | Dead Dependency | Terdaftar di `package.json:13`. Pencarian teks ke seluruh folder `app/`, `components/`, dan `lib/` membuktikan pustaka ini tidak pernah di-import atau dipanggil sama sekali. Generator PDF diimplementasikan murni via HTML print string di `components/PdfGenerator.tsx`. | `package.json:13`, `components/PdfGenerator.tsx:1-226` |
| **Endpoint `/api/dashboard`** | Unused Endpoint | Endpoint ini lengkap (`app/api/dashboard/route.ts`), namun tidak ada satu pun komponen frontend yang memanggilnya via `fetch("/api/dashboard")`. Halaman utama (`app/page.tsx`) adalah Server Component yang mengeksekusi query database langsung secara mandiri. Endpoint ini hanya berstatus "dead API" yang menganggur. | `app/api/dashboard/route.ts:26-101`, hasil grep `fetch("/api/dashboard")` = 0 |
| **Tombol Dark Mode di Header** | Dead UI Element | Elemen `<button>` dengan ikon `<Moon className="w-5 h-5" />` di `components/AppHeader.tsx:22-24` tidak memiliki properti `onClick` atau state toggle. Hanya elemen dekoratif statis. | `components/AppHeader.tsx:22-24` |
| **Dropdown Profil Pengguna** | Dead UI Element | Elemen profil pengguna dengan ikon `<ChevronDown className="w-4 h-4 text-gray-400" />` di `components/AppHeader.tsx:33-46` tidak memiliki menu popover, dropdown list, maupun aksi logout. | `components/AppHeader.tsx:33-46` |
| **Tipe `UploadType.ASET` pada CategorizationRule** | Suspicious / Incomplete Code | Enum `UploadType` memuat `ASET`, dan tabel `CategorizationRule` mengizinkan type `ASET` (`schema.prisma:125`). Namun pada `app/api/upload/route.ts:72-79`, blok pemrosesan `ASET` **sama sekali tidak memanggil `applyRules()`** atau `fetchActiveRules()`. Aturan kategorisasi bertipe ASET tidak akan pernah dieksekusi. | `app/api/upload/route.ts:72-79` |
| **Berkas `CLAUDE.md`** | Redundant Config | Berkas satu baris yang hanya berisi `@AGENTS.md`. | `CLAUDE.md:1` |

### Evidence
- `package.json:13`
- `app/api/dashboard/route.ts:1-102`
- `components/AppHeader.tsx:22-24, 33-46`
- `app/api/upload/route.ts:72-79`
- `CLAUDE.md:1`

---

## 22. Current System State

### Apa yang BISA Dilakukan Sistem Saat Ini (Fungsional)
1. Menerima unggahan berkas spreadsheet (`.xlsx`, `.xls`, `.csv`) untuk jenis data Pemasukan, Pengeluaran, dan Aset Tetap via browser.
2. Membaca buffer berkas di server, membersihkan simbol valuta, mengonversi tanggal format Indonesia/Excel serial number, dan menapis baris rekapitulasi `TOTAL`.
3. Mengisi otomatis kategori atau lini bisnis yang kosong berdasarkan aturan kata kunci aktif yang tersimpan di basis data.
4. Menyimpan data batch unggahan (`UploadBatch`) dan data baris transaksi ke tabel MySQL via Prisma ORM.
5. Menampilkan dashboard eksekutif (Server Component) dengan 4 metrik KPI utama, bar visualisasi 5 kategori pengeluaran teratas, dan tabel riwayat unggahan.
6. Menampilkan laporan Laba Rugi dan Neraca dengan kemampuan filtering 4 entitas bisnis serta ekspor data ke berkas CSV.
7. Menampilkan visualisasi grafik keuangan interaktif (Recharts) dalam format batang/garis untuk skala harian bulanan maupun bulanan tahunan.
8. Menyediakan halaman eksplorasi rincian transaksi (Pemasukan, Pengeluaran, Aset) lengkap dengan filter multi-kolom, paginasi, dan input pencarian dengan saran otomatis (*autocomplete*).
9. Mengelola aturan auto-kategorisasi (tambah kata kunci, atur prioritas, hapus, dan toggle status aktif).
10. Menghasilkan cetakan dokumen PDF Neraca dan Laba Rugi via jendela pratinjau cetak peramban (*browser print dialog*).

### Apa yang BELUM BISA Dilakukan Sistem Saat Ini (Keterbatasan Nyata)
1. **Tidak bisa membatasi hak akses:** Siapa pun yang memiliki URL dapat melihat seluruh data keuangan, mengunggah data, dan menghapus aturan.
2. **Tidak bisa mengedit atau menghapus transaksi individual:** Sekali data diunggah ke database, tidak ada fitur antarmuka atau endpoint API untuk memperbarui atau menghapus baris transaksi tertentu (hanya bisa dihapus manual via SQL atau menghapus seluruh tabel).
3. **Tidak bisa mencatat hutang / kewajiban operasional:** Tabel liabilitas tidak ada di skema; neraca selalu mencatat liabilitas sebagai 0.
4. **Tidak bisa membatalkan / rollback upload:** Jika pengguna mengunggah file yang salah, tidak ada tombol "Batalkan Batch" untuk menghapus batch beserta transaksi anaknya dari antarmuka.
5. **Tidak bisa memproses file secara asinkron di latar belakang:** Jika file memuat ribuan baris, koneksi HTTP akan tertahan (*holding request*) hingga seluruh operasi selesai.
6. **Tidak bisa mengonversi valas secara konsisten di semua laporan:** Transaksi berdenominasi Dolar terkonversi di beberapa modul, namun terabaikan di KPI Dashboard SSR, grafik tahunan, dan PDF.
7. **Tidak bisa menerapkan auto-kategori pada Aset:** Walaupun rule dapat dibuat untuk tipe ASET, parser unggahan aset tidak mengimplementasikan penerapan rules.

### Evidence
- `app/api/upload/route.ts:6-112`
- `app/detail/pemasukan/page.tsx:1-378`
- `prisma/schema.prisma:1-133`

---

## 23. End-to-End System Flow

```mermaid
sequenceDiagram
    autonumber
    actor Pengguna as Pengguna Browser
    participant Page as Next.js Web UI
    participant Handler as Next.js API Handler
    participant ParserLib as parsers.ts & categorize.ts
    participant ExtAPI as ExchangeRate API
    participant ORM as Prisma Client
    participant MySQL as MySQL Database

    Note over Pengguna, MySQL: FASE 1: UNGGAH BERKAS TRANSAKSI
    Pengguna->>Page: Pilih File Excel di /pencatatan & Klik Upload
    Page->>Handler: POST /api/upload (Multipart FormData)
    Handler->>ORM: uploadBatch.create(status: PENDING)
    ORM->>MySQL: INSERT INTO UploadBatch
    Handler->>ParserLib: parsePengeluaran(fileBuffer)
    ParserLib-->>Handler: rows data (bersih dari baris kosong & TOTAL)
    Handler->>ParserLib: fetchActiveRules & applyRules
    ParserLib-->>Handler: enriched rows (kategori terisi otomatis)
    Handler->>ORM: pengeluaran.createMany(enriched)
    ORM->>MySQL: INSERT INTO Pengeluaran (Bulk Rows)
    Handler->>ORM: uploadBatch.update(status: PROCESSED)
    ORM->>MySQL: UPDATE UploadBatch
    Handler-->>Page: HTTP 200 { success: true, totalRows: 29 }
    Page-->>Pengguna: Notifikasi Berhasil & Refresh Tabel Riwayat

    Note over Pengguna, MySQL: FASE 2: MEMBUKA LAPORAN KEUANGAN
    Pengguna->>Page: Navigasi ke Dashboard (Tab FinancialReport)
    Page->>Handler: GET /api/laporan?year=2026&month=9&entitas=SEMUA
    Handler->>ExtAPI: GET kurs USD/IDR (Cached 1 Jam)
    ExtAPI-->>Handler: Nilai Kurs (cth: 15600)
    Handler->>ORM: groupBy Pemasukan & Pengeluaran, findMany Aset
    ORM->>MySQL: SELECT queries
    MySQL-->>ORM: Raw rows
    Handler->>Handler: Hitung Nilai Buku Aset & Konversi USD
    Handler-->>Page: HTTP 200 { labaRugi: {...}, neraca: {...} }
    Page-->>Pengguna: Render Tabel Laba Rugi, Neraca, & Tombol Ekspor CSV
```

### Evidence
- `app/pencatatan/page.tsx:41-89`
- `app/api/upload/route.ts:24-94`
- `components/FinancialReport.tsx:147-158`
- `app/api/laporan/route.ts:19-154`

---

## 24. Feature Dependency Map

```mermaid
flowchart TD
    subgraph CoreData [Data Transaksi Dasar]
        F_Upload[Fitur Upload Berkas]
        F_Rules[Fitur Rules Kategorisasi]
    end

    subgraph DataTables [Penyimpanan Entitas Basis Data]
        T_Batch[(UploadBatch)]
        T_Pemasukan[(Pemasukan)]
        T_Pengeluaran[(Pengeluaran)]
        T_Aset[(Aset Tetap)]
        T_Rules[(CategorizationRule)]
    end

    subgraph ConsumerModules [Modul Konsumen Data]
        M_Dash[Dashboard KPI]
        M_Report[Laporan Keuangan Laba Rugi & Neraca]
        M_Chart[Grafik Tren Finansial]
        M_Pdf[Generator PDF Siap Cetak]
        M_Detail[Tabel Rincian & Autocomplete Search]
    end

    subgraph ExternalDep [Dependensi Eksternal]
        Ext_Rate[Kurs Valas USD API]
    end

    F_Upload --> T_Batch
    F_Upload --> T_Pemasukan
    F_Upload --> T_Pengeluaran
    F_Upload --> T_Aset
    F_Rules --> T_Rules
    T_Rules -. Dibaca saat upload .-> F_Upload

    T_Pemasukan --> M_Dash
    T_Pengeluaran --> M_Dash
    T_Aset --> M_Dash

    T_Pemasukan --> M_Report
    T_Pengeluaran --> M_Report
    T_Aset --> M_Report

    T_Pemasukan --> M_Chart
    T_Pengeluaran --> M_Chart

    T_Pemasukan --> M_Pdf
    T_Pengeluaran --> M_Pdf
    T_Aset --> M_Pdf

    T_Pemasukan --> M_Detail
    T_Pengeluaran --> M_Detail
    T_Aset --> M_Detail

    Ext_Rate -. Konversi Kurs .-> M_Report
    Ext_Rate -. Konversi Kurs .-> M_Detail
    Ext_Rate -. Konversi Kurs .-> M_Dash
```

### Evidence
- `app/api/upload/route.ts:37-79`
- `app/api/laporan/route.ts:43-124`
- `lib/exchangeRate.ts:1-18`

---

## 25. Database-to-Feature Mapping

| Entitas Database | Digunakan Oleh (Modules) | Tujuan & Fungsionalitas | Evidence |
|---|---|---|---|
| **UploadBatch** | `app/api/upload/route.ts`<br>`app/api/batches/route.ts`<br>`app/page.tsx` | Melacak siklus hidup proses unggah berkas, mengisolasi transaksi per batch impor, dan menampilkan riwayat unggahan pada dashboard dan menu pencatatan. | `prisma/schema.prisma:33-45`<br>`app/api/batches/route.ts:5-13` |
| **Pemasukan** | `app/api/upload/route.ts`<br>`app/page.tsx`<br>`app/api/dashboard/route.ts`<br>`app/api/laporan/route.ts`<br>`app/api/laporan-pdf/route.ts`<br>`app/api/chart/route.ts`<br>`app/api/detail/pemasukan/route.ts` | Menyimpan data pendapatan, piutang, status pelunasan, dan menjadi sumber data perhitungan pendapatan Laba Rugi serta grafik tren kas masuk. | `prisma/schema.prisma:49-71`<br>`app/api/laporan/route.ts:43-50` |
| **Pengeluaran** | `app/api/upload/route.ts`<br>`app/page.tsx`<br>`app/api/dashboard/route.ts`<br>`app/api/laporan/route.ts`<br>`app/api/laporan-pdf/route.ts`<br>`app/api/chart/route.ts`<br>`app/api/detail/pengeluaran/route.ts` | Menyimpan rincian beban operasional, pembelian bahan project/produksi, dan menjadi dasar perhitungan beban Laba Rugi serta 5 kategori pengeluaran terbesar. | `prisma/schema.prisma:75-94`<br>`app/page.tsx:85-92` |
| **Aset** | `app/api/upload/route.ts`<br>`app/page.tsx`<br>`app/api/dashboard/route.ts`<br>`app/api/laporan/route.ts`<br>`app/api/laporan-pdf/route.ts`<br>`app/api/detail/aset/route.ts` | Menyimpan kepemilikan aset fisik/modal, harga perolehan, umur ekonomis, dan nilai residu untuk perhitungan aset pada laporan Neraca. | `prisma/schema.prisma:98-117`<br>`app/api/detail/aset/route.ts:37-50` |
| **CategorizationRule** | `app/api/rules/route.ts`<br>`app/api/upload/route.ts`<br>`lib/categorize.ts`<br>`app/rules/page.tsx` | Menyimpan kamus aturan pencocokan kata kunci transaksi otomatis saat berkas diimpor. | `prisma/schema.prisma:122-133`<br>`lib/categorize.ts:28-33` |

### Evidence
- `prisma/schema.prisma:33-133`
- Seluruh file perujuk di atas.

---

## 26. API-to-Feature Mapping

| API Endpoint | Fitur yang Didukung | Konsumen Frontend | Logika Backend Utama | Evidence |
|---|---|---|---|---|
| `POST /api/upload` | Unggah Berkas Transaksi & Aset | `app/pencatatan/page.tsx:279` | Penguraian buffer Excel via SheetJS, pembersihan data, penapisan baris TOTAL, auto-kategori rule, insert bulk `createMany`. | `app/api/upload/route.ts:6-112` |
| `GET /api/batches` | Riwayat Batch Unggahan | `app/pencatatan/page.tsx:243` | Mengambil 20 batch terbaru terurut tanggal menurun beserta cacah relasi anak via Prisma `_count`. | `app/api/batches/route.ts:4-25` |
| `GET /api/dashboard` | Metrik Ringkasan Finansial Bulanan | *Tidak ada konsumen aktif di frontend* (Dead API) | Mengagregasi total pemasukan dan pengeluaran dengan konversi USD, top 5 kategori, dan nilai buku aset. | `app/api/dashboard/route.ts:26-101` |
| `GET /api/chart` | Grafik Tren Keuangan Recharts | `components/FinancialChart.tsx:63` | Mengelompokkan pendapatan dan beban per hari (mode bulanan) atau per bulan (mode tahunan). | `app/api/chart/route.ts:4-74` |
| `GET /api/laporan` | Laporan Laba Rugi & Neraca Multi-Entitas | `components/FinancialReport.tsx:151` | Filter substring entitas, pengelompokan pemasukan/beban, konversi USD, kalkulasi depresiasi aset, penyusunan neraca. | `app/api/laporan/route.ts:19-154` |
| `GET /api/laporan-pdf` | Dokumen PDF Siap Cetak | `components/PdfGenerator.tsx:162` | Agregasi data khusus struktur dokumen cetak tanpa filter entitas (semua unit). | `app/api/laporan-pdf/route.ts:11-55` |
| `GET /api/rules` | Daftar Aturan Auto-Kategori | `app/rules/page.tsx:62` | Mengambil seluruh record aturan diurutkan berdasarkan jenis, prioritas, dan alfabetis. | `app/api/rules/route.ts:5-10` |
| `POST /api/rules` | Pembuatan Aturan Baru | `app/rules/page.tsx:90` | Validasi keberadaan input dan pembuatan record baru di tabel `CategorizationRule`. | `app/api/rules/route.ts:13-38` |
| `DELETE /api/rules` | Penghapusan Aturan | `app/rules/page.tsx:110` | Menghapus record aturan berdasarkan query parameter `id`. | `app/api/rules/route.ts:41-46` |
| `PATCH /api/rules` | Toggle Status Aktif Aturan | `app/rules/page.tsx:120` | Memperbarui kolom boolean `isActive` pada record aturan terkait. | `app/api/rules/route.ts:49-57` |
| `GET /api/detail/pemasukan` | Rincian Tabel Pemasukan & Autocomplete | `app/detail/pemasukan/page.tsx:114`, `components/SearchBar.tsx:51` | Paginasi `skip`/`take`, filtering multi-kolom, pencarian substring `contains`, distinct query saran autocomplete, konversi USD. | `app/api/detail/pemasukan/route.ts:4-81` |
| `GET /api/detail/pengeluaran` | Rincian Tabel Pengeluaran & Autocomplete | `app/detail/pengeluaran/page.tsx:102`, `components/SearchBar.tsx:51` | Paginasi `skip`/`take`, filtering kategori/akun/valas, pencarian nama, distinct query saran autocomplete. | `app/api/detail/pengeluaran/route.ts:4-89` |
| `GET /api/detail/aset` | Rincian Tabel Aset Tetap & Autocomplete | `app/detail/aset/page.tsx:36`, `components/SearchBar.tsx:51` | Paginasi, filtering tahun perolehan, pencarian nama aset, kalkulasi nilai buku dan persentase penyusutan. | `app/api/detail/aset/route.ts:11-53` |

### Evidence
- Seluruh berkas pemanggil di atas.

---

## 27. File-to-Feature Mapping

| Berkas / Direktori | Tanggung Jawab Kode | Fitur / Domain yang Didukung | Evidence |
|---|---|---|---|
| `app/layout.tsx` | Root HTML template, font setup, metadata halaman | Infrastruktur Dasar Layout | `app/layout.tsx:1-29` |
| `app/globals.css` | Konfigurasi Tailwind v4 theme token dan warna dasar | Desain & Tema Gelap | `app/globals.css:1-19` |
| `app/page.tsx` | Server Component Dashboard: Query data paralel, render kartu KPI, Top Kategori, dan tabel batch | Dashboard Utama | `app/page.tsx:1-362` |
| `app/pencatatan/page.tsx` | Drag-and-drop upload cards, state pengunggahan, tabel batch upload | Pencatatan & Impor Berkas | `app/pencatatan/page.tsx:1-445` |
| `app/rules/page.tsx` | Form input aturan baru, filter jenis, pencarian kata kunci, aksi hapus/toggle | Manajemen Aturan Kategori | `app/rules/page.tsx:1-371` |
| `app/detail/pemasukan/page.tsx` | Filter dropdown, penelusuran tabel, paginasi, penampil nilai ganda USD/IDR | Eksplorasi Pemasukan | `app/detail/pemasukan/page.tsx:1-378` |
| `app/detail/pengeluaran/page.tsx` | Filter dropdown kategori/sumber akun, penelusuran tabel pengeluaran | Eksplorasi Pengeluaran | `app/detail/pengeluaran/page.tsx:1-283` |
| `app/detail/aset/page.tsx` | Filter tahun perolehan, tabel rincian aset, bar visualisasi depresiasi | Eksplorasi Aset Tetap | `app/detail/aset/page.tsx:1-188` |
| `components/AppHeader.tsx` | Komponen visual navigasi atas, lonceng notifikasi, profil pengguna | Navigasi & Shell UI | `components/AppHeader.tsx:1-50` |
| `components/AppShell.tsx` | Layout wrapper menggabungkan Sidebar dan Header | Navigasi & Shell UI | `components/AppShell.tsx:1-20` |
| `components/Sidebar.tsx` | Navigasi samping dengan rute Dashboard, Pencatatan, dan Rules | Navigasi & Shell UI | `components/Sidebar.tsx:1-70` |
| `components/SearchBar.tsx` | Input pencarian serbaguna dengan fetch autocomplete dan debounce | Penelusuran & Saran | `components/SearchBar.tsx:1-149` |
| `components/FinancialReport.tsx` | Komponen tab Laba Rugi & Neraca, tabel rincian, dan ekspor CSV | Pelaporan Keuangan | `components/FinancialReport.tsx:1-434` |
| `components/FinancialChart.tsx` | Visualisasi grafik batang/garis interaktif menggunakan Recharts | Grafik & Tren | `components/FinancialChart.tsx:1-219` |
| `components/PdfGenerator.tsx` | Komponen pemicu pembuatan dokumen cetak PDF berbasis HTML window | Cetak PDF | `components/PdfGenerator.tsx:1-226` |
| `lib/prisma.ts` | Inisialisasi Prisma Client singleton dengan global preservation | Lapisan Akses Basis Data | `lib/prisma.ts:1-16` |
| `lib/parsers.ts` | Fungsi pengurai buffer spreadsheet, pembersih angka, validator tanggal | Engine Parsing Berkas | `lib/parsers.ts:1-230` |
| `lib/categorize.ts` | Algoritma matching kata kunci transaksi dengan aturan aktif | Engine Auto-Kategorisasi | `lib/categorize.ts:1-34` |
| `lib/exchangeRate.ts` | Fetcher nilai tukar mata uang USD ke IDR via API publik eksternal | Konversi Valuta Asing | `lib/exchangeRate.ts:1-18` |
| `prisma/schema.prisma` | Definisi skema sumber data MySQL, model, enum, relasi, dan index | Skema Basis Data Relasional | `prisma/schema.prisma:1-133` |
| `prisma/seed-rules.ts` | Skrip pengisi 43 aturan kata kunci bawaan | Inisialisasi Data Awal | `prisma/seed-rules.ts:1-92` |

### Evidence
- Seluruh berkas dalam daftar di atas.

---

## 28. Critical Findings

Urutan temuan teknis paling kritis dan berisiko berdasarkan inspeksi kode:

1. **Ketiadaan Total Autentikasi dan Otorisasi (Keamanan Sangat Kritis):**
   - *Lokasi:* Seluruh rute dan API (`app/api/*`, `app/*`).
   - *Bukti:* Tidak ada berkas `middleware.ts`, tidak ada session verification.
   - *Dampak:* Siapa pun yang dapat menjangkau server aplikasi dapat membaca laporan keuangan rahasia perusahaan, menghapus seluruh aturan kategorisasi via `DELETE /api/rules`, atau menyuntikkan ribuan baris transaksi palsu via `POST /api/upload`.

2. **Inkonsistensi Nilai Finansial Dashboard (Korektness Finansial Kritis):**
   - *Lokasi:* `app/page.tsx:67-71, 102` vs `app/api/dashboard/route.ts:32, 68-73`.
   - *Bukti:* Kartu KPI di `app/page.tsx` menjumlahkan kolom `diterima` tanpa konversi valas (`1 USD` dianggap bernilai `1 IDR`). Sebaliknya, `/api/dashboard` mengalikan USD dengan kurs pasar.
   - *Dampak:* Dashboard utama menyajikan laporan laba rugi dan total pendapatan yang salah secara nominal setiap kali ada transaksi berdenominasi Dolar.

3. **Integritas Transaksi Basis Data Rentan pada Unggah Berkas (Integritas Data Kritis):**
   - *Lokasi:* `app/api/upload/route.ts:28-85`.
   - *Bukti:* Operasi tidak dibungkus `prisma.$transaction()`.
   - *Dampak:* Jika proses bulk insert `createMany` terputus di tengah jalan (misal: koneksi MySQL drop atau syntax error di tengah batch), `UploadBatch` tertinggal dalam status `PENDING` atau `FAILED` sementara separuh data sudah terlanjur tersimpan di database tanpa mekanisme rollback otomatis.

4. **Potensi Denial-of-Service / Out-Of-Memory via File Upload (Stabilitas Kritis):**
   - *Lokasi:* `app/api/upload/route.ts:24-25`.
   - *Bukti:* Buffer file dibaca utuh ke memori server tanpa validasi ukuran maksimum berkas (`file.size`).
   - *Dampak:* Mengunggah berkas Excel berukuran puluhan megabyte dapat memicu lonjakan konsumsi RAM yang membuat proses Node.js crash seketika (*OOM killed*).

5. **Ketiadaan Skema Validasi Runtime (Robustness & Sanitasi):**
   - *Lokasi:* `app/api/rules/route.ts:15`, `app/api/upload/route.ts:10`.
   - *Bukti:* Tidak ada validasi skema runtime formal (Zod/Valibot). Payload JSON hanya diperiksa secara manual dan longgar via `if (!keyword)`.
   - *Dampak:* Kerentanan terhadap input data rusak (*malformed payload*), tipe data yang tidak sesuai, atau nilai numerik di luar batas yang dapat merusak struktur query ORM.

6. **0% Automated Test Coverage (Pemeliharaan & Risiko Regresi):**
   - *Lokasi:* Seluruh repositori.
   - *Bukti:* 0 test file, tidak ada test script di `package.json`.
   - *Dampak:* Setiap perubahan formula kalkulasi depresiasi atau modifikasi parser berisiko tinggi merusak fungsionalitas lain tanpa terdeteksi sebelum aplikasi digunakan di lingkungan nyata.

### Evidence
- `app/api/rules/route.ts:13-57`
- `app/page.tsx:67-71`
- `app/api/upload/route.ts:24, 28-85`
- `package.json:5-10`

---

## 29. Open Questions

Pertanyaan teknis dan domain yang tidak dapat dijawab hanya dari membaca kode repositori dan membutuhkan konfirmasi dari pemilik produk/bisnis:

1. **Bagaimana Kebijakan Multi-Currency Sebenarnya?**
   - *Bagian Kode Ambigu:* `lib/exchangeRate.ts:1` hanya mengonversi mata uang `USD` ke `IDR`. Sementara di `lib/parsers.ts:96`, parser membersihkan simbol mata uang lain seperti Euro (`€`), Pound (`£`), Yen (`¥`), dan Rupee (`₹`).
   - *Pertanyaan:* Apakah perusahaan benar-benar menerima valuta selain USD dan IDR? Jika ya, mengapa endpoint agregasi hanya mengalikan mata uang USD, sementara valuta lainnya akan diperlakukan sebagai IDR?
   - *Evidence:* `lib/parsers.ts:96` vs `app/api/dashboard/route.ts:69` vs `lib/exchangeRate.ts:1`.

2. **Mengapa Nilai Buku Aset Dihitung Menggunakan Tanggal Riil Hari Ini (`new Date()`) dan Bukan Tanggal Periode Laporan?**
   - *Bagian Kode Ambigu:* Pada `app/api/laporan/route.ts:10`, fungsi `calcNilaiBuku` menginisialisasi `const now = new Date();` alih-alih menggunakan parameter `year` dan `month` yang dipilih pengguna pada laporan.
   - *Pertanyaan:* Jika pengguna membuka Laporan Keuangan historis untuk bulan Januari 2024, mengapa nilai buku aset tetap dihitung menyusut hingga bulan saat ini (Oktober 2026) dan bukan nilai buku pada posisi Januari 2024?
   - *Evidence:* `app/api/laporan/route.ts:10-18`.

3. **Apakah Ada Kebutuhan Pencatatan Hutang / Liabilitas dan Modal Awal?**
   - *Bagian Kode Ambigu:* `app/api/laporan/route.ts:147-152` men-set `liabilitas: []`, `totalLiabilitas: 0`, dan `modalPemilik: 0`.
   - *Pertanyaan:* Apakah struktur Neraca memang sengaja tidak mencatat hutang operasional dan modal disetor, atau ini merupakan modul yang tertunda implementasinya?
   - *Evidence:* `app/api/laporan/route.ts:147-152`.

4. **Siapa Saja Pengguna Sistem dan Bagaimana Batasan Hak Aksesnya?**
   - *Bagian Kode Ambigu:* Komponen `components/AppHeader.tsx:35-37` memuat hardcoded `Theodore` dengan role `EXTERNAL`.
   - *Pertanyaan:* Apakah aplikasi ini direncanakan memiliki login berbasis peran (misalnya: Auditor hanya bisa melihat laporan, Administrator bisa mengunggah data dan mengubah rules), atau sistem ini ditujukan murni sebagai alat bantu internal single-user?
   - *Evidence:* `components/AppHeader.tsx:35-37`.

### Evidence
- `lib/parsers.ts:96`
- `app/api/dashboard/route.ts:69`
- `app/api/laporan/route.ts:10, 147-152`
- `components/AppHeader.tsx:35-37`

---

## 30. Recommended Investigation Areas

Area yang layak diselidiki lebih lanjut berdasarkan bukti teknis repositori (tanpa menyarankan solusi/rancangan perbaikan):

1. **Investigasi Konsistensi Angka Finansial di Seluruh Modul:**
   - Melakukan audit silang antara angka yang dihasilkan oleh Server Component Dashboard (`app/page.tsx`), Route Handler Dashboard (`/api/dashboard`), Laporan Keuangan Tabular (`/api/laporan`), Grafik (`/api/chart`), dan Pratinjau Cetak PDF (`/api/laporan-pdf`) menggunakan set data uji yang memuat transaksi valuta asing.
   - *Evidence periksa:* `app/page.tsx:65-104`, `app/api/dashboard/route.ts:67-80`, `app/api/laporan/route.ts:43-95`, `app/api/laporan-pdf/route.ts:22-32`, `app/api/chart/route.ts:36-72`.

2. **Investigasi Performa Pemrosesan Berkas Skala Besar:**
   - Menguji batas ketahanan fungsi `readRows` di `lib/parsers.ts` dan eksekusi `createMany` di `app/api/upload/route.ts` ketika menerima berkas spreadsheet riil berukuran di atas 10.000 baris untuk memverifikasi batas memori V8 dan waktu eksekusi maksimum request (*request timeout*).
   - *Evidence periksa:* `app/api/upload/route.ts:24-79`, `lib/parsers.ts:148-170`.

3. **Investigasi Pemakaian Paket Pihak Ketiga & Bundle Size:**
   - Memeriksa dampak dependensi `@react-pdf/renderer` terhadap ukuran berkas build dan memverifikasi mengapa pustaka tersebut terinstal di `package.json` tanpa adanya implementasi aktif di komponen.
   - *Evidence periksa:* `package.json:13`, `components/PdfGenerator.tsx:1-226`.

4. **Investigasi Aturan Auto-Kategorisasi untuk Tipe Aset:**
   - Menyelidiki mengapa model basis data dan antarmuka mengizinkan pembuatan aturan kategorisasi bertipe `ASET`, sementara kode backend pengunggah aset (`app/api/upload/route.ts:72-79`) sama sekali tidak memanggil fungsi pencocokan aturan.
   - *Evidence periksa:* `app/rules/page.tsx:98`, `prisma/schema.prisma:125`, `app/api/upload/route.ts:72-79`.

### Evidence
- `app/page.tsx:65-104`
- `app/api/upload/route.ts:24-79`
- `package.json:13`
- `app/rules/page.tsx:98`

---

## Kesimpulan

Berdasarkan audit teknis forensik yang telah dilakukan terhadap seluruh berkas, skema basis data, dan konfigurasi, repositori **`sigma_finance`** merupakan sebuah **Minimum Viable Product (MVP) fungsional internal yang solid pada level alur kerja dasar** (impor data spreadsheet, auto-kategorisasi kata kunci, kalkulasi laporan laba rugi/neraca, dan visualisasi grafik berjalan dengan baik). Namun demikian, proyek ini **secara objektif belum memenuhi standar kesiapan produksi (production-ready)** karena memiliki celah keamanan mendasar berupa ketiadaan sistem autentikasi dan otorisasi pada seluruh endpoint, adanya inkonsistensi kalkulasi nilai finansial antar modul akibat perlakuan valuta asing yang parsial, duplikasi logika domain depresiasi aset di 5 lokasi kode, ketiadaan transaksi basis data atomik pada saat unggah berkas, serta ketiadaan pengujian otomatis (*0% test coverage*).

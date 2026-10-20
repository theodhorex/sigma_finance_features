# SIGMA Finance (v2)

Sistem Informasi Manajerial & Administrasi keuangan internal Ichibot: mencatat pemasukan, pengeluaran, aset, pindah akun, dan liabilitas dari file spreadsheet, lalu menyajikan dashboard, Laba Rugi, dan Neraca.

Versi 2 adalah penulisan ulang dari proyek `sigma_finance` sebelumnya: struktur data dibersihkan, logika akuntansi dibuat seimbang (double-entry), dan antarmuka dibangun ulang. Data lama dapat diimpor ke skema baru.

> Status: **v2 sedang dikembangkan** (branch `v2`). Dashboard, halaman Pencatatan, dan API sudah berjalan; halaman lain masih direncanakan (lihat [Rencana pengembangan](#rencana-pengembangan)).

## Teknologi

| Lapisan | Pilihan |
|---|---|
| Framework | Next.js 16.4 (App Router, `cacheComponents`), React 19.3 |
| Bahasa & gaya | TypeScript, Tailwind CSS 4 |
| Database | MySQL / MariaDB lewat Prisma 7.10.1 + `@prisma/adapter-mariadb` |
| Grafik | Recharts 3.10 |
| Impor file | CSV (parser sendiri) dan XLSX/XLS (`xlsx`) |
| Tes | Vitest |
| Paket | pnpm |

> Next.js versi ini memiliki perubahan yang tidak sama dengan versi lama. Baca panduan di `node_modules/next/dist/docs/` sebelum mengubah kode (lihat `AGENTS.md`).

## Memulai

Prasyarat: Node.js, pnpm, dan server MySQL/MariaDB yang berjalan.

```bash
pnpm install
cp .env.example .env        # isi DATABASE_URL, jangan di-commit
pnpm prisma migrate deploy  # membuat tabel
pnpm db:seed                # kategori tujuan awal
pnpm dev                    # http://localhost:3000
```

Opsional, untuk memindahkan data dari database sistem lama (hanya dibaca, tidak diubah; atur sumbernya di `scripts/import-legacy.ts`):

```bash
pnpm db:import-legacy
pnpm db:verify              # cek jumlah baris dan keseimbangan jurnal
```

### Variabel lingkungan

| Variabel | Fungsi |
|---|---|
| `DATABASE_URL` | URL koneksi MySQL, mis. `mysql://user:password@localhost:3306/finance` |
| `USD_IDR_RATE` | (opsional) mengunci kurs USD ke IDR. Tanpa ini kurs diambil dari API publik, lalu fallback 15.500, sehingga angka pemasukan USD bisa bergeser tiap hari |

### Perintah

| Perintah | Fungsi |
|---|---|
| `pnpm dev` / `build` / `start` | Menjalankan, membangun, dan menjalankan versi produksi |
| `pnpm lint` | ESLint |
| `pnpm test` | Tes unit (Vitest) |
| `pnpm db:seed` | Mengisi kategori tujuan awal (idempoten) |
| `pnpm db:import-legacy` | Menyalin data sistem lama ke skema baru (idempoten) |
| `pnpm db:verify` | Verifikasi jumlah baris dan jurnal |

Catatan: `pnpm build` memerlukan database yang terjangkau, karena beberapa route diprerender.

## Fitur yang sudah ada

**Dashboard** (`/`)
- Empat kartu ringkasan: total pemasukan, pengeluaran, net (laba/rugi), dan nilai buku aset.
- Top 5 kategori pengeluaran dan riwayat upload terakhir.
- Rincian Laba Rugi dan Neraca, dengan filter lini bisnis (Semua, Robotics, Store, Project).
- Grafik Keuangan (Recharts): bulanan/tahunan, bar/line, pilihan bulan dan tahun.
- Pembaruan grafik otomatis: polling 30 detik, berhenti saat tab tersembunyi, segera menyegarkan saat tab aktif lagi, koneksi kembali, atau setelah upload sukses. Endpoint memakai ETag sehingga polling tanpa perubahan murah.
- Tema gelap dan terang, sidebar menjadi drawer di layar kecil.

**Pencatatan** (`/pencatatan`)
- Upload CSV/XLSX per tipe (Pemasukan, Pengeluaran, Aset, Pindah Akun, Liabilitas) dengan **pratinjau sebelum disimpan**: jumlah baris valid, error per baris, duplikat, dan hasil auto-kategorisasi.
- Template CSV yang dapat diunduh dan riwayat upload.

**API**
- `GET /api/dashboard`, `GET /api/dashboard/chart`, `GET /api/navigation`
- `POST /api/upload` (`mode=preview|save`)
- `GET /api/reports/export` (Laba Rugi atau Neraca dalam CSV)
- Semua parameter divalidasi (400 untuk input salah).

**Akuntansi**
- Setiap transaksi memposting jurnal berpasangan (utama + sekunder) yang seimbang; Neraca selalu memenuhi Aset = Liabilitas + Ekuitas.
- Auto-kategorisasi berbasis aturan kata kunci.
- Penyusutan aset garis lurus per bulan.
- Upload ganda dicegah dengan `fingerprint`.

## Daftar pembaruan v2 dibanding versi lama

**Data & akuntansi**
- Skema dirancang ulang berbasis skema lama dan dioptimalkan: ID `CHAR(36)`, kolom tanggal bertipe `DATE`, indeks komposit sesuai query laporan.
- Nilai turunan tidak lagi disimpan (`sisa` piutang dan hutang dihitung).
- Kategori pada aturan dan jurnal menjadi relasi ke `KategoriTujuan`, bukan string bebas.
- Jurnal dikelompokkan per kejadian (`grupId`) dan dijamin seimbang; semua sumber (pemasukan, pengeluaran, pindah akun, liabilitas, aset, penyusutan) berelasi dengan cascade, sehingga menghapus satu batch tidak meninggalkan jurnal yatim.
- Tabel baru `PenyusutanAset`; riwayat perubahan aset memakai kolom JSON.
- `UploadBatch` mencatat baris sukses, gagal, dan detail error.
- Laba Ditahan dihitung dari akumulasi laba periode sebelumnya.
- Bug lama diperbaiki: parser CSV tidak lagi merusak angka berformat "1.500".

**Aplikasi**
- Dashboard dan Pencatatan dibangun ulang dengan Server Components dan Client Components seperlunya.
- Agregasi dilakukan di SQL, bukan di JavaScript.
- Grafik memakai Recharts dengan pembaruan otomatis.
- Antarmuka dipoles: token desain bersama, kontras teks sesuai WCAG AA, skip link, tabel dengan header sticky dan hint geser, layout responsif tanpa overflow horizontal. Audit otomatis axe-core tidak menemukan pelanggaran pada halaman yang diuji (Dashboard dan Pencatatan, mode gelap dan terang).
- Tes otomatis (60 tes: kategorisasi, jurnal, penyusutan, parser, upload, ETag, polling, format).

**Proses**
- Dua skill panduan penanganan kegagalan pembaruan data di `.claude/skills/` (`data-refresh-failure`, `chart-refresh-failure`).

## Batasan saat ini

- Menu sidebar selain Dashboard dan Pencatatan belum punya halaman (akan menghasilkan 404).
- Tombol Ekspor PDF dan Upload Baru di dashboard belum terhubung.
- Penyusutan hanya dihitung saat impor atau upload, belum otomatis tiap bulan.
- Upload Aset dan Liabilitas bersifat menambah; saldo awal dengan `cutoff` dan penggantian batch lama belum dibawa dari versi lama.
- Pemasukan dengan `diterima` = 0 belum dijurnal (belum ada akun piutang).
- Filter lini bisnis tidak memengaruhi Neraca (konsolidasi).
- Status "Gagal memperbarui" pada grafik belum membedakan jenis error, belum ada backoff, dan belum ada tombol coba lagi.
- Belum ada autentikasi dan hak akses.
- Tampilan di layar ponsel dan alur klik ujung ke ujung belum diuji otomatis.

## Rencana pengembangan

Urutan menunjukkan prioritas yang disarankan.

1. **Halaman data**: Pemasukan, Pengeluaran, Aset (daftar, detail, nilai buku, jadwal penyusutan), Pindah Akun, Liabilitas, dengan filter, pencarian, dan penelusuran dari dashboard sampai ke jurnal.
2. **Rules Kategori**: UI mengelola aturan auto-kategorisasi, ditambah antrean "Perlu kategori" dan tombol membuat aturan dari baris yang belum terkategori.
3. **Ketahanan pembaruan data**: bedakan error jaringan, server, dan input; backoff untuk error server; tombol "Coba lagi"; penanda umur data. Panduan ada di skill `data-refresh-failure`.
4. **Laporan PDF** dan tombol ekspor yang berfungsi penuh.
5. **Penyusutan otomatis bulanan** dan tutup buku per periode (Laba Ditahan).
6. **Impor lanjutan**: saldo awal dengan cutoff, penggantian batch, pembatalan batch lewat jurnal pembalik.
7. **Kurs USD yang stabil**: kunci kurs atau simpan kurs per transaksi.
8. **Autentikasi dan peran** (admin, finance, viewer) serta jejak audit.
9. **Pengujian**: tes ujung ke ujung di browser, tes layar ponsel, dan tes status gagal.
10. **Perlu keputusan tim finance**: pajak (PPN/PPh), rekonsiliasi bank, laporan umur piutang dan hutang, serta alur persetujuan.

## Struktur proyek

```
app/                 halaman dan route handler (App Router)
  api/               dashboard, chart, navigation, reports, upload
  components/        komponen UI (dashboard, grafik, upload)
  pencatatan/        halaman upload
lib/
  server/            logika domain: kategorisasi, jurnal, penyusutan, laporan, upload
  types/             kontrak data dashboard
  chart-*.ts         util grafik yang aman dipakai di klien
prisma/              schema, migrasi, seed
scripts/             impor dan verifikasi data lama
tests/               tes unit (Vitest)
docs/                dokumentasi (skema database)
.claude/skills/      panduan untuk agen
```

Dokumentasi skema database: [`docs/database.md`](docs/database.md).

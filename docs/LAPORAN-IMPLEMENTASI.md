# Laporan Implementasi Sigma Finance

**Tanggal:** 20 Oktober 2026
**Cakupan:** seluruh yang sudah dibangun terhadap Brief PO (poin 1–5), Langkah 5A-1, Langkah 5A-2, dan penutupan celah audit 20 Okt.
**Verifikasi:** `pnpm tsc --noEmit` bersih, `pnpm eslint` bersih, `pnpm vitest run` = 10 file / 79 test lulus. Aplikasi belum diuji manual di browser.

---

## 1. Gambaran Arsitektur

Sistem berubah dari pencatatan satu arah (string kategori bebas) menjadi **pembukuan berpasangan ganda (double-entry)**.

- **`JurnalNeraca`** adalah buku besar dan **sumber kebenaran tunggal** untuk angka neraca.
- Tabel `Aset` dan `Liabilitas` hanya menyimpan inventaris/rincian sebagai lampiran.
- **`KategoriTujuan`** adalah master akun neraca (pilar, `saldoNormal`, `urutan`, `isSistem`).
- **`CategorizationRule`** menentukan, dari kata kunci transaksi, akun mana yang terdampak dan bagaimana.

Konvensi debit/kredit ada di `docs/konvensi-jurnal.md`:

| Pilar | Bertambah | Berkurang |
|---|---|---|
| Aset | DEBIT | KREDIT |
| Liabilitas | KREDIT | DEBIT |
| Ekuitas | KREDIT | DEBIT |

Akun kontra (misalnya Akumulasi Penyusutan) memakai `saldoNormal` berlawanan, sehingga saldonya negatif di pilar Aset.

---

## 2. Pemetaan ke Brief PO

| Poin brief | Status | Wujud |
|---|---|---|
| 1. Upload Utama (Pemasukan, Pengeluaran, Transfer) | Selesai | Halaman `/pencatatan` memisahkan "File Upload Utama" dan "File Upload Acuan". Transfer = `PINDAH_AKUN`. |
| 2. Upload Acuan Aset/Liabilitas sebagai saldo awal | Selesai (backend + UI) | Upload `ASET`/`LIABILITAS` dengan parameter `cutoff` membuat jurnal `SALDO_AWAL`. Saldo kas awal dan posting penyusutan punya panel sendiri. |
| 3. Ganti nama sidebar Aset | Selesai | "Total Aset bersih dan Penyusutan" (`components/Sidebar.tsx`). |
| 4. Tiga sidebar Aset/Liabilitas/Ekuitas dan CRUD Kategori Tujuan | Selesai | Halaman `/neraca/aset`, `/neraca/liabilitas`, `/neraca/ekuitas`, komponen `NeracaPilarView`, API `/api/kategori-tujuan`. |
| 5. Aturan kategorisasi 7 field | Selesai | Model dan API `/api/rules` divalidasi 7 field, cek sirkularitas, form di `/rules`. |

---

## 3. Yang Dibangun, per Lapisan

### 3.1 Skema database (`prisma/schema.prisma`)
- Enum baru: `NeracaKategori`, `LogikaPerhitungan`, `PosisiMutasi`, `JenisEfek` (UTAMA/SEKUNDER), `SumberJurnal` (PEMASUKAN, PENGELUARAN, TRANSFER, SALDO_AWAL, ADJUSTMENT).
- Model `KategoriTujuan` dan `JurnalNeraca`. `CategorizationRule` diperluas menjadi 7 field.

### 3.2 Logika domain (fungsi murni, mudah diuji)
- **`lib/categorize.ts`**
  - `matchRuleFull` mencocokkan transaksi dengan rule.
  - `buildBalancedJurnalEntries` menghasilkan jurnal seimbang: efek UTAMA pada Kas Berjalan dan efek SEKUNDER pada akun terdampak.
  - `determinePosisiSekunder` menentukan arah debit/kredit sekunder.
  - `calculateSaldoKategori` menghitung saldo dengan `saldoNormal` dan akun kontra.
- **`lib/neraca.ts`**: helper lama yang ditandai `@deprecated` dan diselaraskan.
- **`lib/saldoAwal.ts`**: pembentuk jurnal pembukaan aset, liabilitas, kas, penyusutan bulanan, dan pembayaran liabilitas.
- **`lib/saldoAwalDb.ts`**: penerapan ke database dalam transaksi, dengan penghapusan jurnal lama berdasarkan prefiks `[SALDO_AWAL:…]`.
- **`lib/depresiasi.ts`**: penyusutan garis lurus (tidak diubah).

### 3.3 API
| Endpoint | Fungsi |
|---|---|
| `POST /api/upload` | Upload semua tipe. Memvalidasi `KategoriTujuan`, membuat jurnal atomik, menolak transfer lintas mata uang (422). Untuk ASET/LIABILITAS menerima `cutoff` dan membuat jurnal saldo awal. |
| `/api/rules` | CRUD aturan. Validasi 7 field, anti-sirkularitas, menolak "Laba (Rugi) Berjalan" sebagai target. |
| `/api/kategori-tujuan` (+ `[id]`) | CRUD Kategori Tujuan. |
| `/api/kategori-tujuan/[id]/transaksi` | Rincian transaksi per kategori. `includeReferensi` menampilkan breakdown, POST untuk jurnal adjustment. |
| `GET /api/laporan` | Laba rugi + neraca dari `JurnalNeraca`. Sekarang memuat Laba Ditahan. Logikanya ada di `lib/laporan.ts`. |
| `GET /api/laporan-pdf` | Data untuk PDF. Sekarang memakai `buildLaporan` yang sama dengan `/api/laporan`. |
| `GET /api/dashboard` | Memisahkan kinerja operasional dan arus kas (`arusKas`). |
| `POST /api/saldo-awal/rebuild` | Membangun ulang jurnal pembukaan aset dan liabilitas dari tabel acuan (idempoten). |
| `GET/POST /api/saldo-awal/kas` | Membaca dan mengganti saldo kas awal (Dr Kas / Cr Modal Pemilik). Nominal 0 menghapus. |
| `POST /api/depresiasi/post` | Memposting penyusutan satu bulan (Dr Modal Pemilik / Cr Akumulasi Penyusutan). Idempoten per (tahun, bulan). Mengembalikan 409 jika belum ada saldo awal aset. |
| `PATCH /api/detail/liabilitas` | Pembayaran liabilitas ikut membuat jurnal (Dr Hutang / Cr Kas). |

### 3.4 Antarmuka
- `/pencatatan`: kartu Upload Utama dan Upload Acuan, input tanggal cutoff, panel **Saldo Kas Awal** dan **Posting Penyusutan Bulanan** (`components/SaldoAwalPanel.tsx`).
- `/rules`: form 7 field dan tabel dengan badge kategori neraca.
- `/neraca/aset|liabilitas|ekuitas`: `NeracaPilarView`.
- Laporan (`FinancialReport`): menampilkan baris **Laba Ditahan** (layar dan ekspor CSV).
- PDF (`PdfGenerator`): baris Aset dari jurnal, ditambah Laba Ditahan.

---

## 4. Perubahan 20 Okt 2026 (sesi ini)

### 4.1 Laba Ditahan (Retained Earnings)
**Masalah.** Transaksi operasional biasa hanya menulis satu sisi jurnal (Kas). Sisi ekuitasnya adalah laba bersih bulan berjalan. Bulan-bulan sebelumnya tetap ada di saldo Kas, tetapi tidak punya penampung di pasiva, sehingga `isBalanced` bernilai `false`. Selisih pada data nyata sekitar Rp297 juta.

**Solusi.** `hitungLabaDitahan(awalBulan)` di `lib/laporan.ts`:
- Menjumlahkan efek UTAMA (debit +, kredit −) dari jurnal sumber PEMASUKAN/PENGELUARAN **sebelum awal bulan terpilih**.
- Mengecualikan transaksi yang punya efek SEKUNDER (pinjaman, beli aset, prive, dan sejenisnya). Itu mutasi neraca, bukan laba.
- Dihitung dari jurnal, bukan dari tabel transaksi, sehingga selalu selaras dengan saldo Kas.
- Rumus: `totalEkuitas = Modal Pemilik + Laba Ditahan + Laba Bersih Bulan Berjalan`.

### 4.2 Sumber tunggal untuk PDF
`/api/laporan-pdf` sebelumnya masih menghitung dari tabel `Aset`/`Liabilitas`. Akibatnya angka PDF bisa berbeda dari layar. Logika laporan dipindah ke `lib/laporan.ts` (`buildLaporan`), dan kedua route memakainya. PDF kini juga memuat Kas Berjalan, Laba Ditahan, dan `isBalanced`.

### 4.3 UI saldo kas awal dan penyusutan
Sebelumnya hanya bisa diakses lewat API. Sekarang ada panel di `/pencatatan` yang memakai tanggal cutoff dari halaman yang sama.

### 4.4 Test baru
- `__tests__/lib/laba-ditahan.test.ts`: laba dijumlahkan dengan benar, pinjaman dikecualikan, batas bulan benar.
- `__tests__/api/saldo-awal-kas.test.ts`: validasi input, simpan/ganti/hapus kas awal (kondisi awal dipulihkan setelah test), validasi `depresiasi/post`.

---

## 5. Keputusan Sementara yang Menunggu PO

Kode memakai rekomendasi `docs/rencana-5a2.md` sampai PO memutuskan lain.

| Isu | Dipakai sekarang | Alternatif |
|---|---|---|
| Penyusutan setelah cutoff | B1: diposting bulanan secara eksplisit | B2: otomatis di laba rugi |
| Mata uang non-IDR di file acuan | C1: ditolak (HTTP 422) | C2: dikonversi sekali saat upload |
| Input kas awal | Endpoint dan panel khusus | Digabung ke proses cutoff |

---

## 6. Keterbatasan yang Diketahui

1. **Laba bulan berjalan vs jurnal.** Laba bulan berjalan dihitung dari `Pemasukan.diterima` dikali kurs USD. Jurnal Kas memakai `diterima` (atau `total` jika `diterima` 0) tanpa kurs. Jika data berisi USD atau transaksi belum lunas, `isBalanced` bisa meleset kecil. Menyamakan keduanya adalah tugas lanjutan.
2. **Laba Ditahan tidak difilter per entitas.** Mengikuti neraca yang memang tidak difilter entitas.
3. **Laba Ditahan dihitung sejak awal data.** Jika saldo kas awal diisi untuk menggantikan histori, jurnal Kas historis dan kas awal bisa terhitung dua kali. Pastikan cutoff dan kas awal konsisten dengan data historis yang sudah masuk.
4. **Backfill transaksi historis ke `JurnalNeraca`** belum dijalankan. Langkah ini opsional dan perlu persetujuan PO.
5. **Test API 5A-2 belum lengkap.** Upload dengan cutoff, `rebuild`, dan `depresiasi/post` jalur sukses belum punya integration test.
6. **Perubahan belum di-commit.** Working tree berisi pekerjaan 5A-2 dan sesi ini. Sebaiknya dipecah menjadi commit atomik.

---

## 7. Peta File

```
lib/
  categorize.ts        aturan + jurnal berpasangan
  laporan.ts           buildLaporan, hitungLabaDitahan (baru)
  saldoAwal.ts         pembentuk jurnal pembukaan
  saldoAwalDb.ts       penerapan ke DB
  depresiasi.ts        penyusutan garis lurus
app/api/
  laporan, laporan-pdf, dashboard, upload, rules,
  kategori-tujuan, saldo-awal/{kas,rebuild}, depresiasi/post, detail/*
components/
  SaldoAwalPanel.tsx   (baru) kas awal + posting penyusutan
  NeracaPilarView.tsx, FinancialReport.tsx, PdfGenerator.tsx, Sidebar.tsx
__tests__/
  lib/{categorize,neraca,jurnal-balance,saldoAwal,depresiasi,exchangeRate,laba-ditahan}.test.ts
  api/{dashboard-arus-kas,langkah-5a1,saldo-awal-kas}.test.ts
docs/
  konvensi-jurnal.md, rencana-5a2.md, RENCANA-FASE1-ATURAN-KATEGORISASI.md,
  CHECKPOINT_VS_BRIEF.md, AUDIT_TEKNIS.md, LAPORAN-IMPLEMENTASI.md (dokumen ini)
```

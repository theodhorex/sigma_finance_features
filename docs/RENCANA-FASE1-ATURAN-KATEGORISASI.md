# RENCANA ARSITEKTUR TEKNIS: FASE 1 — ATURAN KATEGORISASI & LOGIKA NERACA GANDA

**Status Dokumen:** Usulan Arsitektur Teknis (Planning Only — Read-Only Audit Basis)  
**Dokumen Pendukung:** [`docs/AUDIT_TEKNIS.md`](file:///home/theo/Documents/magang/project/sigma_finance/docs/AUDIT_TEKNIS.md), [`docs/CHECKPOINT_VS_BRIEF.md`](file:///home/theo/Documents/magang/project/sigma_finance/docs/CHECKPOINT_VS_BRIEF.md)  
**Scope Implementasi:** Fase 1 (Konsep Kas Berjalan, 7 Field CategorizationRule, dan Logika Efek Ganda)  

---

## 1. Ringkasan Perubahan

Fase 1 ini berfokus pada transformasi sistem auto-kategorisasi transaksi dari paradigma substitusi string satu arah (*single-entry text replacement*) menjadi sistem pencatatan neraca dua sisi (*double-entry balancing effect*). Perubahan mencakup perombakan model `CategorizationRule` untuk memuat 7 field bisnis (Keyword, Tipe, Kategori Neraca Utama, Kategori Tujuan Utama, Logika Perhitungan Sistem, Kategori Neraca Terdampak, dan Kategori Tujuan Terdampak) yang memungkinkan sebuah transaksi Pemasukan atau Pengeluaran memiliki dampak simultan terhadap dua akun keuangan yang berbeda.

Selain itu, diperkenalkan konsep "Kas Berjalan" sebagai instrumen likuiditas operasional di bawah pilar Aset yang bergerak dinamis mengikuti arus kas masuk dan keluar. Seluruh perubahan dirancang dengan prinsip *backward-compatible* agar 43 aturan kategorisasi eksisting dan data transaksi yang sudah tersimpan di database tetap utuh dan valid, sekaligus meletakkan fondasi skema yang kokoh untuk pengembangan navigasi 3 sidebar (Aset, Liabilitas, Ekuitas) dan UI CRUD Kategori Tujuan pada Fase 2.

---

## 2. Desain Skema Database

### 2.1 Perubahan Model `CategorizationRule`
Model `CategorizationRule` saat ini di [`prisma/schema.prisma:147-158`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma#L147-L158) hanya memiliki field `id`, `keyword`, `type`, `targetValue`, `priority`, `isActive`, dan `createdAt`. 

Untuk mengakomodasi 7 field bisnis, diusulkan perubahan skema berikut:

```prisma
// Enum kategori neraca utama (3 pilar neraca)
enum NeracaKategori {
  ASET
  LIABILITAS
  EKUITAS
}

// Enum logika dampak ke akun kedua
enum LogikaPerhitungan {
  TIDAK_BERPENGARUH
  MENAMBAH_KATEGORI_LAIN
  MENGURANGI_KATEGORI_LAIN
}

model CategorizationRule {
  id                      String            @id @default(uuid())
  keyword                 String            // Field 1: Kata kunci pencocokan teks deskripsi
  type                    UploadType        // Field 2: PEMASUKAN atau PENGELUARAN (juga mendukung ASET/LIABILITAS)
  kategoriNeraca          NeracaKategori    @default(ASET) // Field 3: Pilar neraca utama transaksi
  kategoriTujuan          String            @default("Kas Berjalan") // Field 4: Sub-kategori akun utama
  logikaPerhitungan       LogikaPerhitungan @default(TIDAK_BERPENGARUH) // Field 5: Logika efek samping
  kategoriNeracaTerdampak NeracaKategori?   // Field 6: Pilar neraca kedua (hanya jika field 5 != TIDAK_BERPENGARUH)
  kategoriTujuanTerdampak String?           // Field 7: Sub-kategori akun kedua
  
  targetValue             String            // Tetap dipertahankan untuk mengisi kolom kategori/liniBisnis transaksi (backward compatibility)
  priority                Int               @default(0) // Bobot prioritas pencocokan
  isActive                Boolean           @default(true) // Toggle aktif/nonaktif
  createdAt               DateTime          @default(now())
  updatedAt               DateTime          @default(now()) @updatedAt

  @@index([type, isActive])
  @@index([keyword])
  @@index([kategoriNeraca, kategoriTujuan])
}
```

### 2.2 Desain Penyimpanan "Kategori Tujuan"
Di Fase 1, UI CRUD Kategori Tujuan belum dibangun (dialokasikan untuk Fase 2). Namun, cara penyimpanan Kategori Tujuan di Fase 1 harus menjamin data bersih dan murah saat dimigrasikan ke Fase 2:

- **Analisis Pendekatan:**
  1. *Opsi String Bebas:* Menyimpan Kategori Tujuan sebagai teks bebas tanpa batasan. Resikonya terjadi typo (misal: `"Kas Berjalan"` vs `"kas berjalan"` vs `"Kas Operasional"`), yang akan menyulitkan agregasi dan menghasilkan data kotor saat Fase 2 dimulai.
  2. *Opsi Enum Tertutup:* Mengunci kategori ke dalam enum Prisma (misal: `enum KategoriTujuan { KAS_BERJALAN, ASET_TETAP, HUTANG_BANK, ... }`). Sangat kaku karena penambahan kategori baru membutuhkan migrasi skema database dan deployment ulang.
  3. *Opsi Tabel Referensi Minimal (Seeded without UI CRUD) [Rekomendasi Arsitek]:*  
     Membuat tabel master minimal `KategoriTujuan` di Prisma yang di-seed dengan daftar kategori standar awal:
     ```prisma
     model KategoriTujuan {
       id             String         @id @default(uuid())
       nama           String         @unique // cth: "Kas Berjalan", "Aset Tetap", "Hutang Bank", "Beban Sewa"
       kategoriNeraca NeracaKategori // ASET, LIABILITAS, atau EKUITAS
       isActive       Boolean        @default(true)
       createdAt      DateTime       @default(now())

       @@index([kategoriNeraca])
     }
     ```
     - Di Fase 1: Formulir pembuatan rule mengambil pilihan Kategori Tujuan dari tabel ini via dropdown (tidak ada input teks bebas sembarangan), dan tabel ini di-seed via skrip `prisma/seed-kategori.ts`. Tidak perlu ada halaman UI CRUD kategori di Fase 1.
     - Di Fase 2: Saat fitur penambahan/pengurangan Kategori Tujuan oleh user dikerjakan, backend sudah siap 100% tanpa perlu refactoring atau migrasi skema sama sekali.

### 2.3 Desain Penyimpanan Efek Samping Transaksi (Kasus 1 & 2)
Ketika transaksi diproses (misal Kasus 1: Pemasukan Pinjaman Bank Rp150jt, atau Kasus 2: Pengeluaran Beli Alat Rp15jt), ada dua entri neraca yang tercipta: efek utama dan efek samping.

- **Opsi Arsitektur Penyimpanan:**
  - *Opsi A: Kolom Tambahan di Model `Pemasukan` & `Pengeluaran`*  
    Menambahkan field `kategoriNeraca`, `kategoriTujuan`, `logikaPerhitungan`, `kategoriNeracaTerdampak`, `kategoriTujuanTerdampak` langsung pada masing-masing tabel `Pemasukan` dan `Pengeluaran`.  
    *Kelemahan:* Redundan di 2 tabel dan menyulitkan query laporan gabungan neraca.
  - *Opsi B: Tabel Jurnal Mutasi Neraca Terpisah (`JurnalNeraca`) [Rekomendasi Arsitek]:*  
    Membuat tabel buku besar (*general ledger*) yang mencatat setiap mutasi neraca (baik efek utama maupun efek samping) per baris transaksi:
    ```prisma
    enum PosisiMutasi {
      DEBIT
      KREDIT
    }

    enum JenisEfek {
      UTAMA
      SEKUNDER
    }

    model JurnalNeraca {
      id                      String         @id @default(uuid())
      tanggal                 DateTime
      kategoriNeraca          NeracaKategori // ASET, LIABILITAS, EKUITAS
      kategoriTujuan          String         // cth: "Kas Berjalan", "Hutang Bank", "Aset Tetap"
      nominal                 Decimal        @db.Decimal(18, 2)
      posisi                  PosisiMutasi   // DEBIT / KREDIT (atau arah penambahan/pengurangan)
      jenisEfek               JenisEfek      @default(UTAMA)
      deskripsi               String?

      pemasukanId             String?
      pemasukan               Pemasukan?     @relation(fields: [pemasukanId], references: [id], onDelete: Cascade)

      pengeluaranId           String?
      pengeluaran             Pengeluaran?   @relation(fields: [pengeluaranId], references: [id], onDelete: Cascade)

      categorizationRuleId    String?
      categorizationRule      CategorizationRule? @relation(fields: [categorizationRuleId], references: [id], onDelete: SetNull)

      createdAt               DateTime       @default(now())

      @@index([tanggal])
      @@index([kategoriNeraca, kategoriTujuan])
      @@index([pemasukanId])
      @@index([pengeluaranId])
    }
    ```
    *Kelebihan Opsi B:*
    1. **Ekspresi Kasus 1 Sangat Bersih:**  
       - Baris Jurnal 1: `kategoriNeraca = ASET`, `kategoriTujuan = "Kas Berjalan"`, `nominal = 150.000.000`, `posisi = DEBIT` (Bertambah), `jenisEfek = UTAMA`.
       - Baris Jurnal 2: `kategoriNeraca = LIABILITAS`, `kategoriTujuan = "Hutang Bank"`, `nominal = 150.000.000`, `posisi = KREDIT` (Bertambah), `jenisEfek = SEKUNDER`.
    2. **Ekspresi Kasus 2 Sangat Jelas (Tanpa Ambiguitas Akun Sejenis):**  
       - Baris Jurnal 1: `kategoriNeraca = ASET`, `kategoriTujuan = "Kas Berjalan"`, `nominal = 15.000.000`, `posisi = KREDIT` (Berkurang), `jenisEfek = UTAMA`.
       - Baris Jurnal 2: `kategoriNeraca = ASET`, `kategoriTujuan = "Aset Tetap"`, `nominal = 15.000.000`, `posisi = DEBIT` (Bertambah), `jenisEfek = SEKUNDER`.
    3. **Siap Menuju Fase 2:** Pada Fase 2, untuk menampilkan rincian transaksi per Kategori Tujuan (seperti contoh brief: Kas Berjalan -> Transaksi 1, Transaksi 2), sistem hanya perlu melakukan `findMany` ke tabel `JurnalNeraca` dengan filter `where: { kategoriTujuan: "Kas Berjalan" }`.

### 2.4 Rencana Migrasi Data untuk 43 `CategorizationRule` Eksisting
Saat ini terdapat **43 baris data** di tabel `CategorizationRule` (diverifikasi pada audit `docs/CHECKPOINT_VS_BRIEF.md` dan [`prisma/seed-rules.ts:9-75`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/seed-rules.ts#L9-L75)):
- 32 rule bertipe `PENGELUARAN` (Grab, Listrik, Gaji, Sewa, dsb.)
- 11 rule bertipe `PEMASUKAN` (Shopee, Project, Robotics, dsb.)

**Skema Nilai Default saat Migrasi:**
1. Untuk 11 Rule `PEMASUKAN`:
   - `kategoriNeraca`: `ASET`
   - `kategoriTujuan`: `"Kas Berjalan"`
   - `logikaPerhitungan`: `TIDAK_BERPENGARUH`
   - `kategoriNeracaTerdampak`: `NULL`
   - `kategoriTujuanTerdampak`: `NULL`
   - `targetValue`: Tetap mempertahankan string lini bisnis lama (misal: `"[Store] Shopee Ichibot Store"`).
2. Untuk 32 Rule `PENGELUARAN`:
   - `kategoriNeraca`: `ASET` (karena pengeluaran operasional mengurangi kas)
   - `kategoriTujuan`: `"Kas Berjalan"`
   - `logikaPerhitungan`: `TIDAK_BERPENGARUH` (beban operasional murni yang memotong laba rugi di akhir periode)
   - `kategoriNeracaTerdampak`: `NULL`
   - `kategoriTujuanTerdampak`: `NULL`
   - `targetValue`: Tetap mempertahankan string kategori lama (misal: `"Transport & Akomodasi"`).
3. **Validitas Rule Lama:**
   Seluruh 43 rule lama **tetap valid 100%** dan dapat langsung digunakan tanpa memaksa pengguna menginput ulang. User hanya perlu mengubah rule tertentu jika transaksi tersebut merupakan pinjaman modal atau pembelian aset modal.

---

## 3. Logika Pemrosesan

### 3.1 Alur Lengkap: Dari Upload Berkas sampai Efek Ganda Tercatat
Alur eksekusi saat file diunggah ke `POST /api/upload`:

```mermaid
flowchart TD
    A[File Diunggah Excel/CSV] --> B[Parse Buffer Menjadi Baris Objek]
    B --> C[Ambil Active Rules via fetchActiveRules]
    C --> D{Loop Setiap Baris Transaksi}
    D --> E[Cek Kecocokan Keyword dengan Deskripsi Transaksi]
    E -- Cocok --> F[Ambil Rule dengan Prioritas Tertinggi]
    F --> G[Set Nilai targetValue ke kategori / liniBisnis]
    F --> H[Buat Entri Jurnal Efek Utama: Kas Berjalan]
    F --> I{Logika Perhitungan?}
    I -- TIDAK_BERPENGARUH --> J[Hanya Simpan Efek Utama]
    I -- MENAMBAH / MENGURANGI --> K[Buat Entri Jurnal Efek Sekunder ke Kategori Terdampak]
    E -- Tidak Cocok --> L[Terapkan Fallback Default: Kas Berjalan, Tanpa Efek Sekunder]
    J --> M[Kumpulkan dalam Prisma Transaction Batch]
    K --> M
    L --> M
    M --> N[Simpan Atomik ke Database: Batch + Transaksi + JurnalNeraca]
```

1. **Penguraian Berkas:** File di-parse menggunakan fungsi parser yang ada di [`lib/parsers.ts`](file:///home/theo/Documents/magang/project/sigma_finance/lib/parsers.ts) (`parsePemasukan` atau `parsePengeluaran`).
2. **Pencocokan Aturan:** Mesin pencocokan [`lib/categorize.ts:applyRules`](file:///home/theo/Documents/magang/project/sigma_finance/lib/categorize.ts#L14-L24) diperluas agar tidak hanya mengembalikan `targetValue`, melainkan mengembalikan objek rule utuh (`RuleMatchResult`).
3. **Penyusunan Entri Jurnal:**
   - **Efek Utama:** Setiap baris Pemasukan secara default menambah akun `kategoriTujuan` (default: "Kas Berjalan" di bawah `ASET`). Setiap baris Pengeluaran secara default mengurangi akun `kategoriTujuan` (default: "Kas Berjalan" di bawah `ASET`).
   - **Efek Sekunder (Jika Ada):** Jika `logikaPerhitungan !== TIDAK_BERPENGARUH`, sistem menyusun entri jurnal kedua dengan `kategoriNeraca = kategoriNeracaTerdampak`, `kategoriTujuan = kategoriTujuanTerdampak`, dan arah mutasi disesuaikan dengan nilai enum (`MENAMBAH_KATEGORI_LAIN` atau `MENGURANGI_KATEGORI_LAIN`).
4. **Penyimpanan Atomik:** Penyimpanan baris transaksi (`pemasukan.createMany` / `pengeluaran.createMany`) dan entri jurnal (`jurnalNeraca.createMany`) dieksekusi bersama status `UploadBatch` di dalam blok `prisma.$transaction()` ([`app/api/upload/route.ts:91-99`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts#L91-L99)).

### 3.2 Penanganan Fallback (Jika Tidak Ada Rule yang Cocok)
- **Kondisi Kode Saat Ini:**
  Di [`app/api/upload/route.ts:83-89`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts#L83-L89) dan [`app/api/upload/route.ts:106-112`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts#L106-L112), jika baris transaksi tidak memiliki nilai kategori bawaan di file Excel dan tidak ada rule yang cocok, nilai `kategori` atau `liniBisnis` dibiarkan kosong string `""`.
- **Perilaku Fallback untuk Efek Neraca di Fase 1:**
  Setiap pemasukan atau pengeluaran riil yang tercatat di rekening bank perusahaan secara faktual mengubah arus kas. Oleh karena itu, jika transaksi tidak cocok dengan rule apa pun:
  - Efek Utama: Tetap dicatat ke `kategoriNeraca = ASET` dan `kategoriTujuan = "Kas Berjalan"`.
  - Field `targetValue` (kategori transaksi): Diberi nilai fallback `"Lain-lain / Belum Terkategori"`.
  - Efek Sekunder: `logikaPerhitungan = TIDAK_BERPENGARUH` (tidak memicu efek samping ke akun hutang atau aset tetap).
  - *Alasan:* Menghindari ketidakseimbangan atau kebocoran saldo kas berjalan akibat transaksi yang belum dibuatkan aturan pencocokannya.

### 3.3 Penayangan Angka "Kas Berjalan" dan Kategori Neraca (Tanpa UI Detail Baru)
Pada Fase 1, UI Sidebar 3 pilar belum dibuat. Angka "Kas Berjalan" dan kategori neraca diintegrasikan ke endpoint pelaporan eksisting:
1. **Endpoint Laporan Neraca ([`app/api/laporan/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/laporan/route.ts)):**
   - Agregasi saldo `Kas Berjalan` dihitung dari tabel `JurnalNeraca` dengan rumus:
     $$\text{Kas Berjalan} = \sum(\text{Debit Kas Berjalan}) - \sum(\text{Kredit Kas Berjalan})$$
   - Objek `neraca.aset` pada respon JSON dipecah menjadi dua komponen:
     - `asetLancar`: `{ kasBerjalan: nominalKasBerjalan }`
     - `asetTetap`: Daftar aset fisik terdepresiasi (dari model `Aset` eksisting via `hitungSemuaAset`).
     - `totalAset`: `kasBerjalan + totalNilaiBukuAsetTetap`.
2. **Endpoint Dashboard ([`app/api/dashboard/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/dashboard/route.ts) & [`app/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/page.tsx)):**
   - Menambahkan field `kasBerjalan` pada kartu ringkasan KPI di samping `totalAset` (Aset Tetap).

---

## 4. Keputusan Arsitektur yang Diusulkan

### a. Kapan Logika Efek Ganda Dieksekusi?

| Aspek | Opsi 1: Saat Upload Berkas (Eager Persistence) | Opsi 2: Dihitung On-The-Fly saat Laporan Dibuka (Lazy Runtime) |
|---|---|---|
| **Mekanisme** | Entri jurnal efek utama dan efek samping langsung dibuat dan disimpan ke tabel `JurnalNeraca` saat `POST /api/upload` berjalan. | Transaksi hanya disimpan biasa. Saat laporan atau dashboard dibuka, server meng-iterasi seluruh baris transaksi dan mencocokkannya ke rule aktif saat itu. |
| **Kelebihan** | 1. Query dashboard dan laporan sangat cepat (cukup agregasi `SUM`).<br>2. Audit trail permanen: histori transaksi di masa lalu tidak berubah-ubah secara liar.<br>3. Sesuai prinsip dasar akuntansi (*immutability of ledger entries*). | 1. Tidak butuh tabel jurnal terpisah.<br>2. Jika user mengubah rule hari ini, angka laporan bulan-bulan lampau otomatis ikut terupdate tanpa re-upload. |
| **Kekurangan** | Jika user memperbarui keyword atau mapping rule di kemudian hari, transaksi yang sudah ter-upload tidak otomatis berubah (membutuhkan fitur utilitas *Re-apply Rules*). | 1. Beban komputasi tinggi ($O(N \text{ transaksi} \times M \text{ rules})$ pada setiap request).<br>2. **Risiko Integritas Data:** Laporan keuangan periode audit lampau bisa bergeser angkanya tanpa disadari hanya karena perubahan keyword rule baru. |

> [!IMPORTANT]  
> **Rekomendasi Arsitek: Opsi 1 (Saat Upload Berkas / Eager Persistence)**  
> Di sistem keuangan, kepastian angka dan jejak audit (*auditability*) jauh lebih penting daripada kalkulasi dinamis. Untuk mengakomodasi perbaikan rule di kemudian hari, cukup disediakan tombol "Terapkan Ulang Rules" (*Re-apply Rules*) pada periode tertentu jika memang diinginkan pengguna.

---

### b. Bagaimana "Kas Berjalan" Direpresentasikan?

| Aspek | Opsi 1: Field Saldo Tunggal yang Di-update (Stateful Counter) | Opsi 2: Dihitung dari Akumulasi Transaksi (Ledger-based Accumulation) |
|---|---|---|
| **Mekanisme** | Menambahkan satu baris/kolom saldo di database (misal `saldoKas: Decimal`) yang nilainya di-tambah/kurang setiap ada transaksi. | Saldo Kas Berjalan dihitung secara matematis dari akumulasi mutasi masuk dikurangi mutasi keluar pada periode berjalan. |
| **Kelebihan** | Query membaca saldo instan ($O(1)$) tanpa kalkulasi. | 1. Integritas data terjamin 100% (*mathematically sound*).<br>2. Bebas risiko *race condition* atau desinkronisasi saldo akibat pembatalan transaksi.<br>3. Mendukung penelusuran saldo *point-in-time* (saldo kas per tanggal tertentu di masa lalu). |
| **Kekurangan** | 1. Sangat rentan *drift* jika ada baris transaksi yang dihapus atau gagal masuk.<br>2. Tidak bisa mengetahui berapa saldo kas pada tanggal 31 Desember tahun lalu tanpa membuat tabel riwayat snapshot yang rumit. | Memerlukan query `SUM` pada tabel jurnal, namun dengan indeks yang tepat pada database MySQL, query ini membutuhkan waktu < 5 ms untuk puluhan ribu baris. |

> [!IMPORTANT]  
> **Rekomendasi Arsitek: Opsi 2 (Dihitung dari Akumulasi Transaksi / Ledger-based)**  
> Jangan pernah menyimpan angka saldo tunggal mutlak yang di-update inkremental tanpa jejak mutasi. Akumulasi berbasis buku besar menjamin transparansi asal-usul uang dan mencegah rusaknya data saat terjadi koreksi.

---

### c. Penanganan Kategori Neraca Terdampak yang SAMA dengan Kategori Neraca Utama (Kasus 2: Beli Alat)

Pada Kasus 2, transaksi pengeluaran beli alat Rp15jt memiliki:
- Efek Utama: Mengurangi "Kas Berjalan" (Kategori Neraca: **Aset**)
- Efek Samping: Menambah "Aset Tetap" (Kategori Neraca Terdampak: **Aset**)

Kedua sisi transaksi bermuara pada pilar neraca yang sama, yaitu **Aset**.

- **Opsi Penanganan:**
  - *Opsi 1: Validasi Longgar (Mengizinkan Input Apa Saja)*  
    Sistem mengizinkan Kategori Neraca Utama sama dengan Kategori Neraca Terdampak tanpa syarat.  
    *Risiko:* Pengguna bisa memilih Kategori Tujuan yang sama persis (misal: Utama = `Aset/Kas Berjalan`, Terdampak = `Aset/Kas Berjalan`), yang menghasilkan mutasi sirkular sia-sia (Kas bertambah dan berkurang dengan angka yang sama).
  - *Opsi 2: Validasi Bersyarat Berdasarkan Kategori Tujuan [Rekomendasi Arsitek]*  
    Sistem memperbolehkan `kategoriNeraca === kategoriNeracaTerdampak` (karena dalam akuntansi transaksi pertukaran aset atau *asset swap* adalah hal yang lumrah), **DENGAN SYARAT** `kategoriTujuan !== kategoriTujuanTerdampak`.  
    *Implementasi:*
    - Pada validasi API (`POST /api/rules`):
      ```typescript
      if (
        body.logikaPerhitungan !== "TIDAK_BERPENGARUH" &&
        body.kategoriNeraca === body.kategoriNeracaTerdampak &&
        body.kategoriTujuan === body.kategoriTujuanTerdampak
      ) {
        return NextResponse.json(
          { error: "Kategori Tujuan Terdampak tidak boleh sama dengan Kategori Tujuan Utama pada pilar neraca yang sama." },
          { status: 400 }
        );
      }
      ```
    - Pada antarmuka form (`app/rules/page.tsx`): Pilihan `kategoriTujuanTerdampak` secara otomatis memfilter atau menonaktifkan opsi yang sedang dipilih di `kategoriTujuan`.

---

### d. Apakah Field 3–7 Wajib Diisi Semua untuk Setiap Rule?

| Aspek | Opsi 1: Semua Field 3–7 Wajib Diisi Selalu | Opsi 2: Field 3–5 Wajib, Field 6–7 Kondisional (Tergantung Field 5) |
|---|---|---|
| **Mekanisme** | Setiap rule wajib mengisi pilar utama, target utama, logika, pilar sekunder, dan target sekunder. | Field 1 (Keyword), 2 (Tipe), 3 (Kategori Neraca), 4 (Kategori Tujuan), dan 5 (Logika) wajib. Jika Field 5 bernilai `TIDAK_BERPENGARUH`, Field 6 & 7 dinonaktifkan (`NULL`). Jika Field 5 bernilai `MENAMBAH...` atau `MENGURANGI...`, Field 6 & 7 wajib diisi. |
| **Kelebihan** | Form selalu seragam tanpa logika sembunyi/muncul. | 1. Sangat intuitif bagi pengguna (transaksi rutin tidak dipaksa memikirkan akun sekunder).<br>2. Mencegah terciptanya entri jurnal palsu atau tidak perlu di database.<br>3. Persis sesuai klausul brief PO: *"Kategori Neraca Terdampak HANYA relevan kalau field 5 bukan 'Tidak berpengaruh'"*. |
| **Kekurangan** | Membingungkan pengguna: untuk pengeluaran bensin biasa (beban operasional murni), user bingung harus memilih akun terdampak apa. | Form frontend membutuhkan sedikit logika kondisional (`disabled` / *conditional render* untuk field 6 dan 7). |

> [!IMPORTANT]  
> **Rekomendasi Arsitek: Opsi 2 (Kondisional Berbasis Field 5)**  
> Ini adalah pendekatan paling manusiawi dan akurat secara domain bisnis. Sebagian besar transaksi harian adalah transaksi operasional satu sisi (kas vs beban/pendapatan berjalan); hanya transaksi khusus (seperti hutang, modal, atau pembelian aset tetap) yang memerlukan konfigurasi efek samping 2-sisi.

---

## 5. Dampak ke Kode yang Sudah Ada

Berdasarkan audit ketergantungan pada [`docs/CHECKPOINT_VS_BRIEF.md`](file:///home/theo/Documents/magang/project/sigma_finance/docs/CHECKPOINT_VS_BRIEF.md) Bagian 6, berikut adalah file-file yang akan tersentuh pada implementasi Fase 1:

1. **Skema & Database:**
   - [`prisma/schema.prisma`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/schema.prisma): Penambahan enum `NeracaKategori`, `LogikaPerhitungan`, `PosisiMutasi`, perombakan model `CategorizationRule`, penambahan model `KategoriTujuan` (referensi) dan `JurnalNeraca`.
   - [`prisma/seed-rules.ts`](file:///home/theo/Documents/magang/project/sigma_finance/prisma/seed-rules.ts): Penyesuaian data 43 rule awal agar menyertakan nilai default field 3–5.
   - *File baru:* `prisma/seed-kategori.ts` untuk mengisi daftar awal Kategori Tujuan standar.

2. **Mesin Logika & Utilitas Domain:**
   - [`lib/categorize.ts`](file:///home/theo/Documents/magang/project/sigma_finance/lib/categorize.ts): Pembaruan tipe `Rule` dan fungsi `applyRules()` agar mengembalikan objek informasi neraca 7 field, bukan sekadar string `targetValue`.
   - [`__tests__/lib/categorize.test.ts`](file:///home/theo/Documents/magang/project/sigma_finance/__tests__/lib/categorize.test.ts): Pembaruan unit test untuk menguji pencocokan aturan 7 field dan logika evaluasi efek samping.

3. **Backend API Handlers:**
   - [`app/api/rules/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/rules/route.ts): Handler `GET` dan `POST` diperbarui untuk memvalidasi dan menyimpan 7 field aturan kategorisasi.
   - [`app/api/upload/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/upload/route.ts): Handler upload Pemasukan dan Pengeluaran diperbarui agar memanggil pembentukan entri `JurnalNeraca` saat rule cocok.
   - [`app/api/laporan/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/laporan/route.ts): Agregasi neraca diperbarui untuk menghitung saldo Kas Berjalan dari `JurnalNeraca`.
   - [`app/api/dashboard/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/dashboard/route.ts): Penambahan agregasi Kas Berjalan pada ringkasan dashboard.

4. **Frontend Components:**
   - [`app/rules/page.tsx`](file:///home/theo/Documents/magang/project/sigma_finance/app/rules/page.tsx): Perombakan antarmuka form penambahan rule untuk menampung 7 field dengan kontrol kondisional (dropdown Neraca Utama, Kategori Tujuan, Logika Perhitungan, Neraca Terdampak, Kategori Tujuan Terdampak) serta penyesuaian kolom tabel daftar rule.

---

## 6. Risiko & Hal yang Perlu Diverifikasi Lagi

1. **Pertanyaan Terbuka: Sinkronisasi Transaksi Pembayaran Hutang Eksisting**  
   Saat ini sudah ada model `Liabilitas` dengan endpoint cicilan di [`app/api/detail/liabilitas/bayar/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/detail/liabilitas/bayar/route.ts). Ketika user membayar cicilan hutang lewat modal tersebut, pembayaran memotong sisa hutang di tabel `Liabilitas`.  
   *Pertanyaan untuk PO:* Apakah pembayaran hutang via modal tersebut juga harus memotong saldo "Kas Berjalan", ataukah pembayaran hutang di masa depan murni diinput lewat upload file Pengeluaran yang dicocokkan dengan rule (Pengeluaran -> Mengurangi Kas Berjalan & Mengurangi Liabilitas)?
2. **Kesesuaian dengan Akun Bank / Sumber Akun Spesifik**  
   Di model `Pemasukan` ada field `akunTujuan` (misal: "Bank BCA", "Kas Toko"), dan di model `Pengeluaran` ada field `sumberAkun`.  
   *Pertanyaan untuk PO:* Apakah "Kas Berjalan" diperlakukan sebagai satu kesatuan saldo kas perusahaan, atau di masa depan perlu dipecah per rekening/sub-kas (misal: "Kas Berjalan - BCA", "Kas Berjalan - Mandiri")? (Di Fase 1 ini kami asumsikan sebagai satu kesatuan pilar kas).
3. **Penanganan Transaksi Masa Lalu (Historis)**  
   Database saat ini sudah memuat 71 Pemasukan dan 278 Pengeluaran. Transaksi historis ini belum memiliki entri `JurnalNeraca`.  
   *Pertanyaan untuk PO:* Apakah perlu disediakan skrip migrasi satu kali (*one-time backfill script*) untuk memproses 71 Pemasukan dan 278 Pengeluaran lama ke dalam `JurnalNeraca` menggunakan 43 rule default, agar saldo Kas Berjalan langsung mencerminkan data historis yang ada?

---

## 7. Urutan Eksekusi yang Disarankan

Rencana implementasi diusulkan dibagi menjadi 5 langkah terurut:

```
Langkah 1: Skema & Migrasi Database
├── Tambah enum NeracaKategori, LogikaPerhitungan, PosisiMutasi, JenisEfek di schema.prisma
├── Perbarui model CategorizationRule dengan field 3 s.d. 7 (default values aman)
├── Buat model KategoriTujuan (referensi) dan model JurnalNeraca
├── Buat skrip seed-kategori.ts dan perbarui seed-rules.ts
└── Jalankan prisma generate & prisma migrate dev

Langkah 2: Core Domain Logic & Unit Tests (TDD)
├── Perbarui interface Rule dan implementasi applyRules di lib/categorize.ts
├── Buat helper kalkulasi mutasi neraca (menghasilkan draft entri JurnalNeraca)
└── Tulis unit tests di __tests__/lib/categorize.test.ts untuk Kasus 1, Kasus 2, dan Fallback

Langkah 3: Backend API Integration
├── Perbarui app/api/rules/route.ts (validasi 7 field, cegah sirkularitas Kasus 2)
├── Perbarui app/api/upload/route.ts (transaksi atomik createMany baris + JurnalNeraca)
└── Perbarui app/api/laporan/route.ts & app/api/dashboard/route.ts (agregasi Kas Berjalan)

Langkah 4: Antarmuka Pengguna (UI Rules Page)
├── Desain ulang form tambah rule di app/rules/page.tsx (input 7 field dengan logika kondisional)
├── Tampilkan badge Kategori Neraca & Kategori Terdampak pada tabel list rules
└── Verifikasi visual interaksi penambahan rule Kasus 1 dan Kasus 2

Langkah 5: Verifikasi End-to-End & Backfill Opsional
├── Uji coba unggah berkas dummy Kasus 1 (Pinjam modal bank Rp150jt) -> pastikan Kas & Hutang bertambah
├── Uji coba unggah berkas dummy Kasus 2 (Beli alat Rp15jt) -> pastikan Kas berkurang & Aset Tetap bertambah
└── (Opsional) Jalankan skrip backfill untuk transaksi historis jika disetujui PO
```

# Konvensi Jurnal Neraca dan Arah Mutasi Debit/Kredit

Dokumen ini mendokumentasikan standar pencatatan jurnal neraca ganda (double-entry bookkeeping) yang berlaku di sistem Sigma Finance terhitung sejak revisi Langkah 3.

---

## 1. Konvensi Debit/Kredit yang Berlaku Sekarang

Pencatatan mutasi pada tabel `JurnalNeraca` dan kalkulasi saldo buku besar menggunakan kaidah akuntansi standar:

### A. Saldo Normal dan Arah Posisi Mutasi
1. **Pilar ASET (termasuk Kas Berjalan, Aset Tetap, Piutang):**
   - Bertambah dicatat pada posisi **`DEBIT`**
   - Berkurang dicatat pada posisi **`KREDIT`**
   - **Rumus Saldo Akun:**
     $$\text{Saldo}(\text{ASET}) = \sum \text{Nominal}(\text{DEBIT}) - \sum \text{Nominal}(\text{KREDIT})$$

2. **Pilar LIABILITAS (termasuk Hutang Bank, Hutang Usaha):**
   - Bertambah dicatat pada posisi **`KREDIT`**
   - Berkurang dicatat pada posisi **`DEBIT`**
   - **Rumus Saldo Akun:**
     $$\text{Saldo}(\text{LIABILITAS}) = \sum \text{Nominal}(\text{KREDIT}) - \sum \text{Nominal}(\text{DEBIT})$$

3. **Pilar EKUITAS (termasuk Modal Pemilik, Prive):**
   - Bertambah dicatat pada posisi **`KREDIT`**
   - Berkurang dicatat pada posisi **`DEBIT`**
   - **Rumus Saldo Akun:**
     $$\text{Saldo}(\text{EKUITAS}) = \sum \text{Nominal}(\text{KREDIT}) - \sum \text{Nominal}(\text{DEBIT})$$

---

### B. Tabel Keputusan Penentuan Posisi Jurnal (Efek Utama vs Sekunder)

Setiap transaksi upload yang memiliki rule ber-efek (`MENAMBAH_KATEGORI_LAIN` atau `MENGURANGI_KATEGORI_LAIN`) menghasilkan pasangan entri jurnal seimbang ($\text{Total DEBIT} = \text{Total KREDIT}$):

| Tipe Transaksi | Efek Utama (Kas Berjalan) | Logika Perhitungan | Pilar Terdampak | Efek Sekunder (Akun Terdampak) | Status Jurnal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PEMASUKAN** | `DEBIT` (+ Kas) | `MENAMBAH_KATEGORI_LAIN` | **LIABILITAS** (cth: Hutang Bank) | `KREDIT` (+ Hutang) | **SEIMBANG** (Dr Kas / Cr Hutang) |
| **PEMASUKAN** | `DEBIT` (+ Kas) | `MENAMBAH_KATEGORI_LAIN` | **EKUITAS** (cth: Setor Modal) | `KREDIT` (+ Ekuitas) | **SEIMBANG** (Dr Kas / Cr Modal) |
| **PEMASUKAN** | `DEBIT` (+ Kas) | `MENGURANGI_KATEGORI_LAIN` | **ASET** (cth: Jual Aset) | `KREDIT` (- Aset Lain) | **SEIMBANG** (Dr Kas / Cr Aset Tetap) |
| **PENGELUARAN** | `KREDIT` (- Kas) | `MENAMBAH_KATEGORI_LAIN` | **ASET** (cth: Beli Aset Tetap) | `DEBIT` (+ Aset Tetap) | **SEIMBANG** (Dr Aset Tetap / Cr Kas) |
| **PENGELUARAN** | `KREDIT` (- Kas) | `MENGURANGI_KATEGORI_LAIN` | **LIABILITAS** (cth: Bayar Pokok Hutang) | `DEBIT` (- Hutang) | **SEIMBANG** (Dr Hutang / Cr Kas) |
| **PENGELUARAN** | `KREDIT` (- Kas) | `MENGURANGI_KATEGORI_LAIN` | **EKUITAS** (cth: Prive) | `DEBIT` (- Ekuitas) | **SEIMBANG** (Dr Prive / Cr Kas) |

Fungsi domain murni untuk menentukan posisi ini diimplementasikan pada `lib/categorize.ts`:
- `determineJurnalPositions(type, logikaPerhitungan, kategoriNeracaTerdampak)`
- `calculateSaldoKategori(kategoriNeraca, debit, kredit)`

---

## 2. Pernyataan Resmi Pencabutan Aturan Lama

> **PERNYATAAN RESMI:**
> Aturan awal yang menyatakan:
> *"Field `posisi` (DEBIT/KREDIT) di tabel JurnalNeraca BUKAN memakai konvensi akuntansi baku. Di sistem ini DEBIT = bertambah dan KREDIT = berkurang untuk SEMUA pilar neraca tanpa pengecualian, dengan rumus saldo SUM(DEBIT) - SUM(KREDIT)"*
> **SECARA RESMI DICABUT DAN DIBATALKAN.**

### Alasan Pencabutan:
1. **Jurnal Tidak Seimbang:** Pada Kasus 1 (Pinjaman Modal Bank Rp150 jt), aturan lama menghasilkan Dr Kas Berjalan Rp150 jt dan Dr Hutang Bank Rp150 jt (Total Debit Rp300 jt, Kredit Rp0). Ini merusak prinsip dasar akuntansi double-entry.
2. **Kompensasi Kesalahan Ganda:** Angka Hutang Bank Rp150 jt pada aturan lama tampak benar hanya karena dua kesalahan saling menutupi (salah catat posisi di-offset oleh salah rumus saldo).
3. **Integritas Neraca:** Untuk menjamin persamaan $\text{Total Aset} = \text{Total Liabilitas} + \text{Total Ekuitas}$ secara substantif, arah mutasi dan rumus saldo harus mengikuti kaidah akuntansi baku.

---

## 3. Daftar Kode Lama yang Memakai Konvensi Lama (Untuk Dibersihkan di Langkah Berikutnya)

Sesuai batasan scope Langkah 3 (file `lib/neraca.ts` dan test-nya dilarang diubah pada langkah ini), kode-kode berikut masih menyimpan sisa konvensi lama dan dijadwalkan untuk dibersihkan/diselaraskan pada langkah refactoring berikutnya:

1. **`lib/neraca.ts`:**
   - **Baris 35–40 (Docstring):**
     Menyatakan bahwa `MENAMBAH_KATEGORI_LAIN` selalu menghasilkan posisi `DEBIT` untuk semua kategori neraca terdampak, termasuk Hutang Bank.
   - **Baris 83–84 (`buildJurnalEntries`):**
     ```typescript
     const posisiSekunder: PosisiMutasi =
       activeRule.logikaPerhitungan === "MENAMBAH_KATEGORI_LAIN" ? "DEBIT" : "KREDIT";
     ```
     Logika ini tidak mempertimbangkan pilar neraca terdampak (`kategoriNeracaTerdampak`), sehingga masih menetapkan `DEBIT` untuk penambahan Liabilitas/Ekuitas. Fungsi ini saat ini sudah tidak digunakan oleh endpoint upload baru (karena endpoint upload menggunakan `determineJurnalPositions` dari `lib/categorize.ts`), namun perlu direfaktor agar konsisten.

2. **`__tests__/lib/neraca.test.ts`:**
   - **Baris 8–59 (Test Kasus 1):**
     Menguji bahwa pinjaman bank menghasilkan `Hutang Bank` dengan `posisi: "DEBIT"`.
   - **Baris 192–219 (Test Logika Pengurangan):**
     Menguji pelunasan hutang bank yang mengharapkan `posisi: "KREDIT"`.

Kedua file di atas sengaja tidak disentuh pada Langkah 3 untuk mematuhi larangan modifikasi di luar scope file, dan akan diselaraskan pada langkah kerja berikutnya.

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

## 3. Status Pembersihan Kode Lama (Diselesaikan di Langkah 4)

Pada Langkah 4, seluruh sisa konvensi lama telah dibersihkan dan diselaraskan:
1. **`lib/neraca.ts`:**
   - Docstring telah diperbarui mengikuti standar akuntansi berpasangan ganda.
   - Fungsi `buildJurnalEntries` telah ditandai `@deprecated` dan logikanya telah diselaraskan menggunakan `determinePosisiSekunder` sehingga menghasilkan jurnal yang selalu seimbang.
2. **`__tests__/lib/neraca.test.ts`:**
   - Seluruh 6 unit test telah diselaraskan agar mengharapkan posisi baku:
     - Kasus 1: `Hutang Bank` bertambah pada posisi **`KREDIT`**.
     - Pelunasan: `Hutang Bank` berkurang pada posisi **`DEBIT`**.

---

## 4. Dashboard: Kinerja Operasional vs Arus Kas

Dashboard (`/api/dashboard`) secara tegas memisahkan dua dimensi finansial yang berbeda:

### A. Kinerja Operasional (Laba Rugi Periodik)
- Mengukur pendapatan dan beban usaha murni dalam periode yang dipilih (`month` 0-indexed).
- Transaksi neraca ganda (`MENAMBAH_KATEGORI_LAIN` seperti pencairan pinjaman bank atau pembelian aset fisik) **dikecualikan dari metrik operasional** (`pemasukan`, `pengeluaran`, dan `net`).
- Oleh karena itu, pada transaksi pinjaman modal bank (Kasus 1), metrik operasional bernilai `net = 0` karena pinjaman bank bukan laba/pendapatan operasional perusahaan.

### B. Posisi Kas & Arus Kas (`arusKas`)
- Mengukur likuiditas riil pergerakan uang kas:
  - **`saldoKas`**: Saldo kas berjalan kumulatif dari awal historis hingga akhir periode (`SUM(DEBIT) - SUM(KREDIT)`). Konsisten dengan `kasBerjalanDariJurnal`.
  - **`penerimaanKas`**: Total mutasi kas masuk (`DEBIT` Kas Berjalan dengan `jenisEfek: UTAMA`) di dalam bulan berjalan.
  - **`pengeluaranKas`**: Total mutasi kas keluar (`KREDIT` Kas Berjalan) di dalam bulan berjalan.
  - **`arusKasBersih`**: `penerimaanKas - pengeluaranKas`.
- Pada Kasus 1 (Pinjaman Modal BCA Rp150.000.000):
  - Kinerja Operasional: `net = 0` (bukan pendapatan usaha).
  - Arus Kas: `penerimaanKas = 150.000.000`, `arusKasBersih = 150.000.000` (uang kas riil bertambah di rekening).
- Pada Kasus 2 (Pengadaan Mesin Laser Rp15.000.000):
  - Kinerja Operasional: `net = 0` (bukan beban usaha).
  - Arus Kas: `pengeluaranKas = 15.000.000`, `arusKasBersih = -15.000.000` (uang kas riil keluar untuk investasi aset).

---

## 5. Laba Ditahan & Keseimbangan Pasca-Backfill

> **UPDATE 20 Okt 2026:** Laba Ditahan sudah diimplementasi (`hitungLabaDitahan` di `lib/laporan.ts`; `totalEkuitas = modalPemilik + labaDitahan + labaBersih`). Peringatan di bawah dipertahankan sebagai latar belakang.

> [!WARNING]
> **Prasyarat Integritas Neraca Pasca-Backfill:**
> Saat ini, formula modal pemilik dihitung sebagai:
> $$\text{modalPemilik} = \text{modalAwal} + \text{totalEkuitasDariJurnal}$$
> Formula ini **belum memuat akun Laba Ditahan (Retained Earnings) dari akumulasi periode-periode lalu**.
> 
> Konsekuensinya:
> - Saat transaksi historis di-backfill ke tabel `JurnalNeraca`, akun `Kas Berjalan` akan menampung seluruh akumulasi laba operasional dari bulan-bulan sebelumnya, sehingga sisi **ASET akan membesar**.
> - Namun sisi **PASIVA belum memiliki penampung laba periode lalu** tersebut (karena `labaBersih` yang ada saat ini hanya mencakup bulan berjalan).
> - Akibatnya, `isBalanced` **akan bernilai `false` (tidak seimbang)** setelah backfill sampai fitur akumulasi Laba Ditahan diimplementasikan pada **Langkah 6**.

---

## 6. Lembar Pengesahan

Disetujui oleh: `<nama>`, tanggal: `<tanggal>`


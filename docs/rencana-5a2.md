# Rencana Teknis Langkah 5A-2: Upload Acuan Saldo Awal & Sumber Kebenaran Tunggal Neraca

**Status Dokumen:** DIIMPLEMENTASI (19 Okt 2026) dengan rekomendasi dokumen ini sebagai keputusan sementara: B1 (posting penyusutan bulanan), C1 (tolak non-IDR, HTTP 422), saldo kas awal lewat endpoint khusus. Ubah bila PO memutuskan lain.
**Implementasi:** `lib/saldoAwal.ts` (fungsi murni), `lib/saldoAwalDb.ts`, `POST /api/upload` (ASET/LIABILITAS, param `cutoff`), `POST /api/saldo-awal/rebuild`, `POST|GET /api/saldo-awal/kas`, `POST /api/depresiasi/post`, `/api/laporan` (sumber tunggal JurnalNeraca), `PATCH /api/detail/liabilitas` (jurnal pembayaran).
**Rekonsiliasi:** file acuan = patokan saldo di cutoff; jurnal SALDO_AWAL hanya mencatat selisih terhadap jurnal transaksi yang sudah ada (menggantikan rumus "replace penuh" di poin (e) agar tidak hitung ganda dengan aset/hutang yang masuk lewat Pemasukan/Pengeluaran).
**Laba Ditahan lintas bulan (poin d):** DIIMPLEMENTASI (20 Okt 2026) lewat `hitungLabaDitahan` di `lib/laporan.ts`. Lihat `docs/LAPORAN-IMPLEMENTASI.md`.  
**Prasyarat:** Langkah 5A-1 selesai (model `KategoriTujuan` dengan `saldoNormal`, `JurnalNeraca.sumber`, validasi aturan, dan endpoint rincian transaksi).

---

## (a) Sumber Kebenaran Tunggal (*Single Source of Truth*) di `/api/laporan`

### 1. Kondisi Saat Ini di `app/api/laporan/route.ts` (Risiko Hitung Ganda)
Saat ini, [`app/api/laporan/route.ts`](file:///home/theo/Documents/magang/project/sigma_finance/app/api/laporan/route.ts) menggabungkan dua sumber data sekaligus (tabel fisik `Aset` / `Liabilitas` ditambah `JurnalNeraca`):
- **Baris 121–149:** Membaca seluruh baris tabel `prisma.aset.findMany()` secara langsung dan menghitung `totalNilaiBukuAsetTetap`.
- **Baris 204–216:** Menghitung `totalAset = totalNilaiBukuAsetTetap + totalAsetDariJurnal`.
- **Baris 219–241:** Membaca seluruh baris tabel `prisma.liabilitas.findMany()` secara langsung (`sisa > 0`) dan menghitung `totalLiabilitasFisik`.
- **Baris 244–255:** Menghitung `totalLiabilitas = totalLiabilitasFisik + totalLiabilitasDariJurnal`.
- **Baris 269–270:** Menghitung `modalAwal = totalNilaiBukuAsetTetap - totalLiabilitasFisik`, lalu `modalPemilik = modalAwal + totalEkuitasDariJurnal`.

Apabila upload acuan (`ASET` dan `LIABILITAS`) membuat entri pembukaan di `JurnalNeraca` (`sumber = SALDO_AWAL`), maka mempertahankan penjumlahan di atas akan menyebabkan **hitung ganda (*double counting*)**: aset tetap dan liabilitas akan dihitung satu kali dari tabel fisik (`totalNilaiBukuAsetTetap` & `totalLiabilitasFisik`) dan dihitung kedua kalinya dari `JurnalNeraca` (`totalAsetDariJurnal` & `totalLiabilitasDariJurnal`).

### 2. Rencana Perubahan ke Sumber Kebenaran Tunggal (`JurnalNeraca`)
Begitu jurnal pembukaan (`sumber = SALDO_AWAL`) aktif di Langkah 5A-2:
1. **Perhitungan Angka Neraca Murni dari `JurnalNeraca`:**
   - **Sisi Aset (`totalAset`):** Diambil **100% dari `totalAsetDariJurnal`** (yang mencakup `Kas Berjalan`, `Aset Tetap` dari saldo awal + perolehan baru, dikurangi `Akumulasi Penyusutan Aset Tetap` yang bernilai negatif karena `saldoNormal = KREDIT` di pilar `ASET`).
   - **Sisi Liabilitas (`totalLiabilitas`):** Diambil **100% dari `totalLiabilitasDariJurnal`** (yang mencakup saldo awal `Hutang Bank`, `Hutang Perorangan`, `Hutang Usaha` + mutasi pinjaman/pelunasan dari jurnal).
   - **Sisi Ekuitas (`modalPemilik`):** Diambil **100% dari `totalEkuitasDariJurnal`** (di mana `Modal Pemilik` telah memuat jurnal penyeimbang saldo awal `sumber = SALDO_AWAL` ditambah setoran modal / prive dari transaksi). Rumus jembatan lama `modalAwal = totalNilaiBukuAsetTetap - totalLiabilitasFisik` pada baris 269 **dihapus**.
2. **Fungsi Tabel `Aset` dan `Liabilitas` Fisik:**
   - Tabel `prisma.aset` (baris 121–147) dan `prisma.liabilitas` (baris 219–239) tetap dapat dibaca **hanya sebagai lampiran daftar rincian inventaris fisik (`asetDetail` dan `liabilitasDetail`)** untuk keperluan tampilan sub-tabel/lampiran UI, namun **tidak lagi dijumlahkan ke dalam `totalAset`, `totalLiabilitas`, maupun `modalPemilik`**.
3. **Ringkasan Baris Kode `app/api/laporan/route.ts` yang Terpengaruh:**
   - **Baris 216:** `const totalAset = totalNilaiBukuAsetTetap + totalAsetDariJurnal;` $\rightarrow$ diubah menjadi `const totalAset = totalAsetDariJurnal;`.
   - **Baris 255:** `const totalLiabilitas = totalLiabilitasFisik + totalLiabilitasDariJurnal;` $\rightarrow$ diubah menjadi `const totalLiabilitas = totalLiabilitasDariJurnal;`.
   - **Baris 269–270:** `const modalAwal = totalNilaiBukuAsetTetap - totalLiabilitasFisik; const modalPemilik = modalAwal + totalEkuitasDariJurnal;` $\rightarrow$ diubah menjadi `const modalPemilik = totalEkuitasDariJurnal;`.

---

## (b) Penyusutan Aset Tetap: Transisi dari Kalkulasi Dinamis ke Jurnal

### 1. Kondisi Saat Ini (`lib/depresiasi.ts`)
Saat ini [`lib/depresiasi.ts`](file:///home/theo/Documents/magang/project/sigma_finance/lib/depresiasi.ts#L38-L130) menghitung `akumulasiDepresiasi` dan `nilaiBuku` secara dinamis (*on-the-fly*) dengan metode garis lurus (*straight-line*):
$$\text{Depresiasi Bulanan} = \frac{\text{Harga Beli} - \text{Nilai Residu}}{\text{Umur Ekonomis (Tahun)} \times 12}$$
$$\text{Nilai Buku}(t) = \text{Harga Beli} - \text{Akumulasi Depresiasi}(t)$$

### 2. Mekanisme Masuknya Penyusutan ke `JurnalNeraca`
Agar nilai buku di `JurnalNeraca` konsisten dengan harga perolehan dan penyusutannya, pencatatan dibagi menjadi dua fase terhadap **Tanggal Cutoff Saldo Awal ($T_{\text{cutoff}}$)**:

1. **Sampai Tanggal Cutoff ($t \le T_{\text{cutoff}}$) — Jurnal Pembukaan (`sumber = SALDO_AWAL`):**
   Saat file acuan `ASET` diunggah dengan tanggal cutoff $T_{\text{cutoff}}$, sistem menghitung untuk seluruh baris aset:
   - $\text{Total Harga Perolehan} = \sum \text{hargaBeli}$
   - $\text{Total Akumulasi Penyusutan Awal} = \sum \text{hitungDepresiasiAset}(a, T_{\text{cutoff}}).\text{akumulasiDepresiasi}$
   - $\text{Total Nilai Buku Bersih Awal} = \text{Total Harga Perolehan} - \text{Total Akumulasi Penyusutan Awal}$
   - **Jurnal Pembukaan Aset (`sumber = SALDO_AWAL`, tanggal = $T_{\text{cutoff}}$):**
     - **DEBIT** `Aset Tetap` (pilar `ASET`, `saldoNormal = DEBIT`) sebesar $\text{Total Harga Perolehan}$.
     - **KREDIT** `Akumulasi Penyusutan Aset Tetap` (pilar `ASET`, `saldoNormal = KREDIT`) sebesar $\text{Total Akumulasi Penyusutan Awal}$.
     - **KREDIT** `Modal Pemilik` (pilar `EKUITAS`, `saldoNormal = KREDIT`) sebesar $\text{Total Nilai Buku Bersih Awal}$ (sebelum dikurangi saldo awal liabilitas).
   - Dengan rumus `calculateSaldoKategori`:
     - Saldo `Aset Tetap` = $+\text{Total Harga Perolehan}$
     - Saldo `Akumulasi Penyusutan Aset Tetap` = $-\text{Total Akumulasi Penyusutan Awal}$ (negatif sebagai pengurang aset)
     - Kontribusi bersih ke `totalAsetDariJurnal` = $\text{Total Nilai Buku Bersih Awal}$ — **sama persis dengan nilai buku dinamis pada tanggal cutoff**.

2. **Setelah Tanggal Cutoff ($t > T_{\text{cutoff}}$) — Penyusutan Periodik (`sumber = ADJUSTMENT`):**
   Untuk bulan-bulan setelah $T_{\text{cutoff}}$, terdapat dua opsi arsitektur yang diajukan untuk dipilih PO:
   - **Opsi B1 (Jurnal Penyesuaian Bulanan Eksplisit / Idempoten per Periode — Direkomendasikan):**
     Menyediakan fungsi/proses tutup buku atau *posting* penyusutan bulanan (`POST /api/depresiasi/post?year=&month=`) yang menghitung beban penyusutan bulan berjalan dari daftar aset aktif dan mencatat jurnal seimbang (`sumber = ADJUSTMENT`):
     - **DEBIT** `Modal Pemilik` / Beban Penyusutan (atau mengurangi Laba/Ekuitas)
     - **KREDIT** `Akumulasi Penyusutan Aset Tetap`
     Secara idempoten per `(year, month)` agar tidak pernah tercatat ganda.
   - **Opsi B2 (Beban Penyusutan Masuk Laba Rugi + Jurnal Akumulasi Otomatis):**
     Beban penyusutan bulan berjalan dimasukkan sebagai komponen beban di `labaRugi.beban` (mengurangi `labaBersih` di sisi Pasiva) dan secara simultan diakumulasikan ke `Akumulasi Penyusutan Aset Tetap` di sisi Aset.

---

## (c) Jurnal Pembukaan Liabilitas, Validasi Kategori, dan Mata Uang Non-IDR

1. **Dasar Nominal Jurnal Pembukaan Liabilitas Memakai `sisa` (Bukan `nominal`):**
   - Kewajiban riil perusahaan pada tanggal cutoff saldo awal adalah porsi hutang yang **belum dilunasi** (`sisa = nominal - terbayar`).
   - Oleh karena itu, jurnal pembukaan liabilitas (`sumber = SALDO_AWAL`) hanya mengambil baris dengan `sisa > 0`, menggunakan nilai **`sisa`**:
     - **DEBIT** `Modal Pemilik` (pilar `EKUITAS`) sebesar $\sum \text{sisa}$
     - **KREDIT** `<Kategori Liabilitas>` (pilar `LIABILITAS`, cth: `Hutang Bank`, `Hutang Perorangan`, `Hutang Usaha`) sebesar $\sum \text{sisa}$ per kategori.

2. **Perilaku untuk Kategori Tabel `Liabilitas` yang Tidak Ada di `KategoriTujuan`:**
   - Berdasarkan audit data saat ini di tabel `Liabilitas`, terdapat kategori seperti `'Hutang Pajak'`, `'Hutang Operasional'`, dan `'Lainnya'` yang belum terdaftar di 8 kategori standar `KategoriTujuan`.
   - **Usulan Perilaku (Fail-Fast dengan Daftar Lengkap):**
     Saat upload file acuan `LIABILITAS`, sistem memvalidasi seluruh baris terhadap tabel `KategoriTujuan` (harus terdaftar, `aktif = true`, dan `kategoriNeraca = "LIABILITAS"`).
     - Jika ada satu atau lebih baris yang kategorinya tidak valid/tidak ditemukan, **seluruh batch ditolak secara atomik (HTTP 422)** tanpa menyimpan sebagian data.
     - Response error mengembalikan daftar lengkap baris dan nama kategori yang bermasalah (contoh: `Baris 3 ("Hutang Pajak"), Baris 7 ("Hutang Operasional") tidak terdaftar sebagai Kategori Tujuan aktif pada pilar LIABILITAS. Tambahkan kategori tersebut terlebih dahulu di menu Kategori Tujuan atau sesuaikan nama kategori pada file.`).

3. **Perilaku Mata Uang Non-IDR pada Upload Acuan:**
   - **Opsi C1 (Tolak Non-IDR dengan HTTP 422 — Konsisten dengan Transfer 5A-1):**
     Menolak baris acuan `LIABILITAS` yang memiliki `mataUang !== "IDR"` dengan HTTP 422 dan meminta nilai dikonversi ke IDR pada file acuan saldo awal agar nilai pembukaan buku besar (`JurnalNeraca`) bersifat tetap (*historical cost* dalam IDR) dan tidak berubah-ubah mengikuti fluktuasi kurs harian API.
   - **Opsi C2 (Konversi Kurs Saat Upload & Kunci Nilai IDR di Jurnal):**
     Mengalikan `sisa` dengan kurs `getExchangeRate("USD", "IDR")` pada saat upload berlangsung dan menyimpan nilai IDR yang sudah dikunci ke `JurnalNeraca`.
   - *Rekomendasi:* **Opsi C1** (atau Opsi C2 dengan kurs tetap saat cutoff) karena saldo awal neraca tidak boleh berubah-ubah setiap kali halaman laporan dimuat ulang.

---

## (d) Saldo Kas Awal, Tanggal Cutoff, Kas Historis Rp297.056.010,42, dan Laba Ditahan

1. **Mengapa Saldo Kas Awal Tidak Ada di File Acuan Aset/Liabilitas:**
   - File acuan `ASET` hanya berisi inventaris aset tetap fisik (mesin, peralatan, kendaraan), dan file `LIABILITAS` hanya berisi daftar hutang. Keduanya tidak memuat posisi saldo kas/rekening bank awal.

2. **Hubungan dengan Kas Historis `Rp297.056.010,42` dan Laba Ditahan (*Retained Earnings*):**
   - Di database saat ini terdapat **71 baris `Pemasukan`** dan **278 baris `Pengeluaran`** historis dengan selisih arus kas bersih historis sebesar **`Rp297.056.010,42`**.
   - Apabila seluruh transaksi operasional historis tersebut di-backfill ke `JurnalNeraca`:
     - Akun `Kas Berjalan` (pilar `ASET`) akan bertambah sebesar `+Rp297.056.010,42`.
     - Namun pada laporan bulanan berjalan (misal bulan setelah periode historis), `labaBersih` hanya menghitung pendapatan dikurangi beban **pada bulan yang sedang dipilih**, sedangkan akumulasi laba bersih dari bulan-bulan sebelumnya (`Rp297.056.010,42`) belum masuk ke `Modal Pemilik` maupun akun `Laba Ditahan`.
     - Akibatnya, sisi `ASET` akan lebih besar `Rp297.056.010,42` dibanding sisi `PASIVA` ($\text{isBalanced} = \text{false}$).

3. **Usulan Bentuk Input Saldo Kas Awal & Tanggal Cutoff ($T_{\text{cutoff}}$):**
   - **Pendekatan Cutoff Bersih (Saldo Awal per $T_{\text{cutoff}}$):**
     Menetapkan satu tanggal cutoff pembukaan buku (misal `2026-01-01` atau akhir periode historis) dan menyediakan parameter/endpoint input **Saldo Kas Awal (`saldoKasAwal` & `tanggalCutoff`)** pada saat inisialisasi acuan:
     - Mencatat jurnal pembukaan (`sumber = SALDO_AWAL`, tanggal = $T_{\text{cutoff}}$):
       - **DEBIT** `Kas Berjalan` (`ASET`) = nominal saldo kas awal (misal `Rp297.056.010,42` jika cutoff ditarik setelah transaksi historis).
       - **KREDIT** `Modal Pemilik` (`EKUITAS`) = nominal yang sama.
   - **Syarat `isBalanced` untuk Transaksi Lintas Bulan Setelah Cutoff (Laba Ditahan):**
     Agar `isBalanced` selalu bernilai `true` pada bulan mana pun ($m$) setelah $T_{\text{cutoff}}$, perhitungan Ekuitas pada `/api/laporan` untuk periode akhir bulan $T_{\text{end}}$ wajib menyertakan **Laba (Rugi) Ditahan (*Retained Earnings*)** dari transaksi operasional antara $T_{\text{cutoff}}$ sampai awal bulan berjalan ($T_{\text{start}} - 1$):
     $$\text{Total Ekuitas}(T_{\text{end}}) = \text{Modal Pemilik (Jurnal)} + \text{Laba Ditahan}(T_{\text{cutoff}} \text{ s.d. } T_{\text{start}}-1) + \text{Laba Bersih Bulan Berjalan}(T_{\text{start}} \text{ s.d. } T_{\text{end}})$$
     Dengan persamaan ini, setiap rupiah kas masuk/keluar operasional pada bulan-bulan lalu yang mengendap di saldo kumulatif `Kas Berjalan` akan selalu diimbangi secara presisi oleh `Laba Ditahan` di sisi Ekuitas.

---

## (e) Idempotensi Upload Ulang Acuan: Ganti Secara Atomik (`sumber = SALDO_AWAL`)

### 1. Spesifikasi Perilaku Idempoten (Replace Atomik)
Jika pengguna mengunggah ulang file acuan `ASET` atau `LIABILITAS`, sistem **tidak boleh menggandakan** saldo awal melainkan **mengganti (*replace*) secara atomik** hanya data dan jurnal pembukaan yang berasal dari `SALDO_AWAL`.

### 2. Langkah Implementasi di Dalam `prisma.$transaction`
Untuk memastikan pembaruan `ASET` tidak menghapus saldo awal `LIABILITAS` (dan sebaliknya), pembedaan dilakukan melalui `deskripsi` berprefiks atau penanda sub-sumber pada jurnal `SALDO_AWAL`:

1. **Saat Upload Ulang Acuan `ASET`:**
   Di dalam satu transaksi database (`prisma.$transaction`):
   - Hapus seluruh baris jurnal pembukaan aset sebelumnya:
     ```ts
     await tx.jurnalNeraca.deleteMany({
       where: {
         sumber: "SALDO_AWAL",
         deskripsi: { startsWith: "[SALDO_AWAL:ASET]" },
       },
     });
     ```
   - Ganti data tabel fisik `Aset` acuan (hapus batch acuan `ASET` sebelumnya dan simpan baris `ASET` baru).
   - Hitung ulang $\text{Total Harga Beli}$, $\text{Total Akumulasi Penyusutan Cutoff}$, dan $\text{Nilai Buku Bersih Aset} = \text{Harga Beli} - \text{Akumulasi Penyusutan}$.
   - Buat baris `JurnalNeraca` baru (`sumber: "SALDO_AWAL"`, `deskripsi: "[SALDO_AWAL:ASET] ..."`):
     - **DEBIT** `Aset Tetap` = $\text{Total Harga Beli}$
     - **KREDIT** `Akumulasi Penyusutan Aset Tetap` = $\text{Total Akumulasi Penyusutan Cutoff}$ (jika $> 0$)
     - **KREDIT** `Modal Pemilik` = $\text{Nilai Buku Bersih Aset}$

2. **Saat Upload Ulang Acuan `LIABILITAS`:**
   Di dalam satu transaksi database (`prisma.$transaction`):
   - Validasi seluruh kategori baris liabilitas terhadap tabel `KategoriTujuan` aktif pilar `LIABILITAS` (jika gagal, batalkan sebelum menyentuh data lama).
   - Hapus seluruh baris jurnal pembukaan liabilitas sebelumnya:
     ```ts
     await tx.jurnalNeraca.deleteMany({
       where: {
         sumber: "SALDO_AWAL",
         deskripsi: { startsWith: "[SALDO_AWAL:LIABILITAS]" },
       },
     });
     ```
   - Ganti data tabel fisik `Liabilitas` acuan.
   - Kelompokkan $\sum \text{sisa}$ per `kategori` liabilitas, lalu buat baris `JurnalNeraca` baru (`sumber: "SALDO_AWAL"`, `deskripsi: "[SALDO_AWAL:LIABILITAS] ..."`):
     - **KREDIT** `<Kategori Tujuan Liabilitas>` = $\sum \text{sisa}_{\text{kategori}}$
     - **DEBIT** `Modal Pemilik` = $\sum \text{sisa}_{\text{total}}$

### 3. Efek terhadap `Modal Pemilik` dan Jurnal Transaksi Lain
- **Efek ke `Modal Pemilik`:**
  - Jurnal pembukaan `ASET` memberi **KREDIT** pada `Modal Pemilik` sebesar $+\text{Nilai Buku Bersih Aset}$.
  - Jurnal pembukaan `LIABILITAS` memberi **DEBIT** pada `Modal Pemilik` sebesar $-\text{Total Sisa Liabilitas}$.
  - Saldo bersih `Modal Pemilik` dari pembukaan (`kredit - debit`) secara otomatis menjadi:
    $$\text{Modal Pemilik Awal} = \text{Nilai Buku Bersih Aset Awal} - \text{Total Sisa Liabilitas Awal}$$
  - Ketika file acuan `ASET` atau `LIABILITAS` diunggah ulang, entri `[SALDO_AWAL:ASET]` atau `[SALDO_AWAL:LIABILITAS]` lama dihapus dan diganti dengan yang baru, sehingga saldo `Modal Pemilik` langsung ter-rekalibrasi secara akurat tanpa pernah terhitung ganda.
- **Keamanan Jurnal Transaksi Operasional:**
  - Seluruh jurnal dengan `sumber` selain `SALDO_AWAL` (`PEMASUKAN`, `PENGELUARAN`, `TRANSFER`, `ADJUSTMENT`) **sama sekali tidak tersentuh** saat upload ulang acuan.

---

## Ringkasan Keputusan PO yang Ditunggu untuk Eksekusi Langkah 5A-2

1. **Penyusutan Setelah Tanggal Cutoff (Poin b):** Apakah menggunakan **Opsi B1** (endpoint/proses posting jurnal penyesuaian penyusutan bulanan `sumber = ADJUSTMENT`) atau **Opsi B2** (otomatis dihitung saat query laporan)?
2. **Mata Uang Non-IDR pada File Acuan (Poin c):** Apakah ditolak dengan **HTTP 422 (Opsi C1)** atau dikonversi satu kali saat upload (**Opsi C2**)?
3. **Input Saldo Kas Awal & Cutoff (Poin d):** Apakah saldo kas awal diinput melalui endpoint/form khusus saldo awal atau disertakan pada proses inisialisasi cutoff bersama perhitungan Laba Ditahan?

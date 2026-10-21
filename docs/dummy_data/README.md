# Data dummy untuk uji upload

Berkas contoh untuk halaman [Pencatatan](/pencatatan). Setiap tipe tersedia dalam dua format: `.csv` (UTF-8 dengan BOM) dan `.xlsx` (sheet pertama dibaca). Semua tanggal berada di Oktober 2026 dan memakai akun, kategori, serta keyword rule yang sudah ada di database, jadi sebagian besar baris terkategori otomatis.

| Tipe di wizard | Berkas | Baris | Yang diuji |
|---|---|---|---|
| Pemasukan | `dummy_pemasukan` | 8 | Lunas, sebagian, belum lunas, pemasukan USD (Paypal), keyword `DP` |
| Pengeluaran | `dummy_pengeluaran` | 10 | Keyword `Arduino`, `Filamen`, `Gaji`, `Iklan`, `Bensin`, `Grab`, `Hotel`; satu baris tanpa rule (`ATK`); satu baris USD |
| Aset | `dummy_aset` | 6 | Aset lengkap dan satu aset tanpa umur ekonomis (status Belum Lengkap) |
| Pindah Akun | `dummy_pindah_akun` | 5 | Antar-rekening IDR dan satu pindah USD ke IDR dengan nominal tujuan (selisih kurs) |
| Liabilitas | `dummy_liabilitas` | 5 | Hutang Usaha, Operasional, Bank (dengan bunga), Pajak; lunas, sebagian, belum lunas |
| Pengeluaran | `dummy_pengeluaran_bermasalah` | 7 | 1 baris valid dan 5 baris rusak, baris `Total` dilewati. Harus muncul 5 galat dengan nomor baris |

## Cara menguji
1. Buka `/pencatatan`, pilih tipe, lalu unggah berkas yang sesuai. Tipe harus cocok dengan berkas.
2. Periksa pratinjau: jumlah baris valid, galat, duplikat, dan baris terkategori otomatis.
3. Simpan, lalu cek halaman terkait (`/pemasukan`, `/pengeluaran`, `/aset-bersih`, `/pindah-akun`, `/liabilitas`), dashboard bulan Oktober 2026, dan riwayat upload.
4. Uji duplikat: unggah berkas yang sama sekali lagi. Semua baris harus terdeteksi duplikat dan tidak tersimpan dua kali.
5. Uji galat: unggah `dummy_pengeluaran_bermasalah`. Hanya 1 baris yang boleh tersimpan.

## Catatan
- Mengunggah berkas ini **menambah data** ke database (dan mengubah angka dashboard Oktober 2026). Gunakan database uji, atau hapus batch-nya setelah selesai.
- Kolom wajib: Pemasukan `Tanggal, Keterangan, Total`; Pengeluaran `Tanggal, Nama, Nominal`; Aset `Nama Aset, Harga Beli`; Pindah Akun `Tanggal, Dari Akun, Ke Akun, Nominal`; Liabilitas `Tanggal, Nama, Nominal`.
- Format tanggal `DD/MM/YYYY`. Angka boleh `1.000.000`, `1,234.56`, atau `Rp 5.000`.
- Kurs USD untuk laporan dikunci 15.500, jadi baris USD akan dikonversi dengan kurs itu.

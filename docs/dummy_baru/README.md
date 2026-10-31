# Data dummy baru (November 2026)

Rangkaian kedua berkas contoh untuk halaman [Pencatatan](/pencatatan), sejajar dengan `docs/dummy_data` (Oktober 2026) tetapi berisi transaksi November 2026 dengan nama, nilai, dan nomor referensi `DUM2-*` yang berbeda. Jadi kedua rangkaian bisa diunggah berurutan tanpa terdeteksi sebagai duplikat. Setiap tipe tersedia dalam `.csv` (UTF-8 dengan BOM) dan `.xlsx` (sheet pertama dibaca). Akun, kategori, dan kata kunci aturan sama dengan rangkaian lama.

| Tipe di wizard | Berkas | Baris | Yang diuji |
|---|---|---|---|
| Pemasukan | `dummy_pemasukan` | 9 | Lunas, sebagian (DP proyek), belum lunas, pemasukan USD (Paypal), tiga marketplace |
| Pengeluaran | `dummy_pengeluaran` | 11 | Kata kunci `Arduino`, `Filamen`, `Gaji`, `Iklan`, `Bensin`, `Grab`, `Hotel`, `Servo`; satu baris tanpa aturan (lakban); `Pembelian Alat` otomatis menjadi aset Belum Lengkap; satu baris USD |
| Aset | `dummy_aset` | 6 | Aset lengkap, satu dengan URL gambar `https`, satu tanpa umur ekonomis (Belum Lengkap) |
| Pindah Akun | `dummy_pindah_akun` | 6 | Antar-rekening IDR dan satu Paypal USD ke BNI IDR dengan selisih kurs |
| Liabilitas | `dummy_liabilitas` | 5 | Hutang Usaha, Operasional, Bank (bunga 8,25%), Pajak; lunas, sebagian, belum lunas |
| Pemasukan | `dummy_pemasukan_bermasalah` | 7 | 1 baris valid dan 5 baris rusak (tanggal tidak ada, keterangan kosong, total nol, total bukan angka, mata uang salah); baris `Total` dilewati. Harus muncul 5 galat di baris 3 sampai 7 |

## Cara menguji
1. Buka `/pencatatan`, pilih tipe, unggah berkas yang sesuai, lalu periksa pratinjau.
2. Simpan, lalu cek halaman terkait dan dashboard November 2026.
3. Unggah berkas yang sama sekali lagi: baris Pemasukan, Pengeluaran, dan Pindah Akun harus terdeteksi duplikat; Aset dan Liabilitas dilaporkan sudah ada.
4. Unggah `dummy_pemasukan_bermasalah`: hanya 1 baris yang boleh tersimpan.

## Catatan
- Mengunggah berkas ini **menambah data** dan mengubah angka dashboard November 2026. Gunakan database uji atau hapus batch-nya setelah selesai.
- Sudah diperiksa lewat parser aplikasi (CSV dan XLSX memberi hasil sama): semua berkas valid memberi 0 galat.
- Tanggal `DD/MM/YYYY`; kurs USD untuk laporan dikunci 15.500.

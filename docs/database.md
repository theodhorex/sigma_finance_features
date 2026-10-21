# Skema Database SIGMA Finance

Sumber: `prisma/schema.prisma` (MySQL, Prisma 7). Basis: schema project `sigma_finance` sebelumnya, dioptimalkan.
Daftar optimasi ada di komentar kepala schema.

## Model
`UploadBatch`, `KategoriTujuan`, `Pemasukan`, `Pengeluaran`, `Aset`, `PenyusutanAset`, `AsetHistory`,
`CategorizationRule`, `PindahAkun`, `Liabilitas`, `JurnalNeraca`.

## Perubahan dari versi lama
| Area | Lama | Sekarang |
|---|---|---|
| ID | `VARCHAR(191)` | `CHAR(36)` |
| Tanggal | `DATETIME` | `DATE` |
| `Pemasukan.sisa`, `Liabilitas.sisa` | disimpan | dihitung |
| Kategori di rule & jurnal | string bebas | FK ke `KategoriTujuan` |
| `JurnalNeraca` | FK hanya ke pemasukan/pengeluaran, tanpa pengelompokan | `grupId` + FK ke semua sumber (cascade) |
| Upload ganda | tidak dicegah | `fingerprint` unik |
| Penyusutan | tidak ada tabel | `PenyusutanAset` (diposting idempoten dari bulan pembelian aset lengkap paling awal sampai bulan berjalan `Asia/Jakarta` maksimal umur ekonomis saat simpan unggahan Aset, edit atribut susut aset, atau `POST /api/depresiasi/otomatis`) |
| `UploadBatch` | hanya `totalRows` | + `successRows`, `failedRows`, `errorDetails` |
| `AsetHistory.changes` | `TEXT` | `JSON` |
| Kolom baru | - | `noReferensi`, `noSeri`, `supplier`, `bungaPersen`, `nominalTujuan`, `Aset.pengeluaranId` |
| Aset dari Pengeluaran | tidak terhubung | `Aset.pengeluaranId` (`CHAR(36)` unique nullable, FK ke `Pengeluaran.id`, onDelete: SetNull) |
| Liabilitas sebagai acuan | unggah ulang menggandakan hutang | `Liabilitas.kunciAcuan` (`CHAR(64)` unique nullable, SHA-256 dari nama, kategori, pihakPemberi, noReferensi ternormalisasi). Baris yang sudah ada tidak dijurnal ulang; hanya `jatuhTempo`, `bungaPersen`, `catatan` yang diperbarui; selisih nominal/terbayar menjadi peringatan |
| Aset sebagai acuan | unggah ulang aset berkode ditolak, tanpa kode digandakan | Tanpa kolom baru. Baris file dicocokkan dengan aset yang ada: kode sama, lalu nama (huruf kecil, spasi dirapikan) + tanggal pembelian sama (aset berkode hanya cocok dengan yang belum berkode). Yang cocok tidak dijurnal ulang dan `hargaBeli` tidak diubah; hanya `kode`/`tahunPembelian` (bila kosong), `noSeri`, `spesifikasi`, `lokasi`, `supplier`, `keterangan`, `imageUrl`, `umurEkonomisThn`, `nilaiResidu` yang diperbarui (sel kosong di file tidak menghapus data) dengan satu entri `AsetHistory` (UPDATE, "Diperbarui dari unggahan <berkas>") dalam transaksi simpan. Harga beli berbeda dan baris baru yang mirip aset hasil pengeluaran menjadi peringatan |

## Invarian di service layer
1. Per `grupId` di `JurnalNeraca`: total DEBIT = total KREDIT.
2. Tepat satu FK sumber terisi (kecuali SALDO_AWAL / ADJUSTMENT).
3. Saldo: ASET = D - K; LIABILITAS dan EKUITAS = K - D.

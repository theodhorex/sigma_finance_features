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
| Penyusutan | tidak ada tabel | `PenyusutanAset` |
| `UploadBatch` | hanya `totalRows` | + `successRows`, `failedRows`, `errorDetails` |
| `AsetHistory.changes` | `TEXT` | `JSON` |
| Kolom baru | - | `noReferensi`, `noSeri`, `supplier`, `bungaPersen`, `nominalTujuan`, `Aset.pengeluaranId` |
| Aset dari Pengeluaran | tidak terhubung | `Aset.pengeluaranId` (`CHAR(36)` unique nullable, FK ke `Pengeluaran.id`, onDelete: SetNull) |

## Invarian di service layer
1. Per `grupId` di `JurnalNeraca`: total DEBIT = total KREDIT.
2. Tepat satu FK sumber terisi (kecuali SALDO_AWAL / ADJUSTMENT).
3. Saldo: ASET = D - K; LIABILITAS dan EKUITAS = K - D.

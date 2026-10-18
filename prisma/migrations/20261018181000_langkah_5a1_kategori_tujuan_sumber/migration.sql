-- AlterTable: KategoriTujuan
ALTER TABLE `KategoriTujuan`
    ADD COLUMN `saldoNormal` ENUM('DEBIT', 'KREDIT') NOT NULL DEFAULT 'DEBIT',
    ADD COLUMN `urutan` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `isSistem` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

-- CreateIndex
CREATE INDEX `KategoriTujuan_kategoriNeraca_urutan_idx` ON `KategoriTujuan`(`kategoriNeraca`, `urutan`);

-- Rename "Laba Berjalan" -> "Laba (Rugi) Berjalan"
UPDATE `KategoriTujuan` SET `nama` = 'Laba (Rugi) Berjalan' WHERE `nama` = 'Laba Berjalan';
UPDATE `CategorizationRule` SET `kategoriTujuan` = 'Laba (Rugi) Berjalan' WHERE `kategoriTujuan` = 'Laba Berjalan';
UPDATE `CategorizationRule` SET `kategoriTujuanTerdampak` = 'Laba (Rugi) Berjalan' WHERE `kategoriTujuanTerdampak` = 'Laba Berjalan';
UPDATE `JurnalNeraca` SET `kategoriTujuan` = 'Laba (Rugi) Berjalan' WHERE `kategoriTujuan` = 'Laba Berjalan';

-- Upsert & Update 8 Kategori Standar
UPDATE `KategoriTujuan` SET `saldoNormal` = 'DEBIT', `urutan` = 1, `isSistem` = true, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `nama` = 'Kas Berjalan';
UPDATE `KategoriTujuan` SET `saldoNormal` = 'DEBIT', `urutan` = 2, `isSistem` = true, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `nama` = 'Aset Tetap';

INSERT INTO `KategoriTujuan` (`id`, `nama`, `kategoriNeraca`, `saldoNormal`, `urutan`, `isActive`, `isSistem`, `createdAt`, `updatedAt`)
SELECT UUID(), 'Akumulasi Penyusutan Aset Tetap', 'ASET', 'KREDIT', 3, true, true, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `KategoriTujuan` WHERE `nama` = 'Akumulasi Penyusutan Aset Tetap');
UPDATE `KategoriTujuan` SET `saldoNormal` = 'KREDIT', `urutan` = 3, `isSistem` = true, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `nama` = 'Akumulasi Penyusutan Aset Tetap';

UPDATE `KategoriTujuan` SET `saldoNormal` = 'KREDIT', `urutan` = 4, `isSistem` = false, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `nama` = 'Hutang Bank';
UPDATE `KategoriTujuan` SET `saldoNormal` = 'KREDIT', `urutan` = 5, `isSistem` = false, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `nama` = 'Hutang Perorangan';

INSERT INTO `KategoriTujuan` (`id`, `nama`, `kategoriNeraca`, `saldoNormal`, `urutan`, `isActive`, `isSistem`, `createdAt`, `updatedAt`)
SELECT UUID(), 'Hutang Usaha', 'LIABILITAS', 'KREDIT', 6, true, false, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `KategoriTujuan` WHERE `nama` = 'Hutang Usaha');
UPDATE `KategoriTujuan` SET `saldoNormal` = 'KREDIT', `urutan` = 6, `isSistem` = false, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `nama` = 'Hutang Usaha';

UPDATE `KategoriTujuan` SET `saldoNormal` = 'KREDIT', `urutan` = 7, `isSistem` = true, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `nama` = 'Modal Pemilik';
UPDATE `KategoriTujuan` SET `saldoNormal` = 'KREDIT', `urutan` = 8, `isSistem` = true, `updatedAt` = CURRENT_TIMESTAMP(3) WHERE `nama` = 'Laba (Rugi) Berjalan';

-- AlterTable: JurnalNeraca (tambah kolom sumber)
ALTER TABLE `JurnalNeraca`
    ADD COLUMN `sumber` ENUM('PEMASUKAN', 'PENGELUARAN', 'TRANSFER', 'SALDO_AWAL', 'ADJUSTMENT') NOT NULL DEFAULT 'ADJUSTMENT';

-- Backfill sumber untuk baris yang ada berdasarkan FK
UPDATE `JurnalNeraca` SET `sumber` = 'PEMASUKAN' WHERE `pemasukanId` IS NOT NULL;
UPDATE `JurnalNeraca` SET `sumber` = 'PENGELUARAN' WHERE `pengeluaranId` IS NOT NULL;

-- AlterTable
ALTER TABLE `CategorizationRule` ADD COLUMN `kategoriNeraca` ENUM('ASET', 'LIABILITAS', 'EKUITAS') NOT NULL DEFAULT 'ASET',
    ADD COLUMN `kategoriNeracaTerdampak` ENUM('ASET', 'LIABILITAS', 'EKUITAS') NULL,
    ADD COLUMN `kategoriTujuan` VARCHAR(191) NOT NULL DEFAULT 'Kas Berjalan',
    ADD COLUMN `kategoriTujuanTerdampak` VARCHAR(191) NULL,
    ADD COLUMN `logikaPerhitungan` ENUM('TIDAK_BERPENGARUH', 'MENAMBAH_KATEGORI_LAIN', 'MENGURANGI_KATEGORI_LAIN') NOT NULL DEFAULT 'TIDAK_BERPENGARUH',
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

-- CreateTable
CREATE TABLE `KategoriTujuan` (
    `id` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `kategoriNeraca` ENUM('ASET', 'LIABILITAS', 'EKUITAS') NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `KategoriTujuan_nama_key`(`nama`),
    INDEX `KategoriTujuan_kategoriNeraca_idx`(`kategoriNeraca`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JurnalNeraca` (
    `id` VARCHAR(191) NOT NULL,
    `tanggal` DATETIME(3) NOT NULL,
    `kategoriNeraca` ENUM('ASET', 'LIABILITAS', 'EKUITAS') NOT NULL,
    `kategoriTujuan` VARCHAR(191) NOT NULL,
    `nominal` DECIMAL(18, 2) NOT NULL,
    `posisi` ENUM('DEBIT', 'KREDIT') NOT NULL,
    `jenisEfek` ENUM('UTAMA', 'SEKUNDER') NOT NULL DEFAULT 'UTAMA',
    `deskripsi` VARCHAR(191) NULL,
    `pemasukanId` VARCHAR(191) NULL,
    `pengeluaranId` VARCHAR(191) NULL,
    `categorizationRuleId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `JurnalNeraca_tanggal_idx`(`tanggal`),
    INDEX `JurnalNeraca_kategoriNeraca_kategoriTujuan_idx`(`kategoriNeraca`, `kategoriTujuan`),
    INDEX `JurnalNeraca_pemasukanId_idx`(`pemasukanId`),
    INDEX `JurnalNeraca_pengeluaranId_idx`(`pengeluaranId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `CategorizationRule_kategoriNeraca_kategoriTujuan_idx` ON `CategorizationRule`(`kategoriNeraca`, `kategoriTujuan`);

-- CreateIndex
CREATE INDEX `Liabilitas_mataUang_idx` ON `Liabilitas`(`mataUang`);

-- CreateIndex
CREATE INDEX `Pemasukan_liniBisnis_idx` ON `Pemasukan`(`liniBisnis`);

-- CreateIndex
CREATE INDEX `Pemasukan_mataUang_idx` ON `Pemasukan`(`mataUang`);

-- CreateIndex
CREATE INDEX `Pengeluaran_mataUang_idx` ON `Pengeluaran`(`mataUang`);

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_pemasukanId_fkey` FOREIGN KEY (`pemasukanId`) REFERENCES `Pemasukan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_pengeluaranId_fkey` FOREIGN KEY (`pengeluaranId`) REFERENCES `Pengeluaran`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_categorizationRuleId_fkey` FOREIGN KEY (`categorizationRuleId`) REFERENCES `CategorizationRule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

/*
  Warnings:

  - Added the required column `kategori` to the `ImportBatch` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `ImportBatch` ADD COLUMN `kategori` ENUM('PEMASUKAN', 'PENGELUARAN', 'ASET') NOT NULL,
    MODIFY `status` ENUM('MENUNGGU', 'DIPROSES', 'SELESAI', 'GAGAL') NOT NULL DEFAULT 'MENUNGGU';

-- CreateTable
CREATE TABLE `ImportRow` (
    `id` VARCHAR(191) NOT NULL,
    `importBatchId` VARCHAR(191) NOT NULL,
    `tanggal` DATETIME(3) NOT NULL,
    `keterangan` VARCHAR(191) NOT NULL,
    `nominal` DECIMAL(18, 2) NOT NULL,
    `kategori` ENUM('PEMASUKAN', 'PENGELUARAN', 'ASET') NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ImportRow` ADD CONSTRAINT `ImportRow_importBatchId_fkey` FOREIGN KEY (`importBatchId`) REFERENCES `ImportBatch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

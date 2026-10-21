/*
  Warnings:

  - A unique constraint covering the columns `[pengeluaranId]` on the table `Aset` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `Aset` ADD COLUMN `pengeluaranId` CHAR(36) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Aset_pengeluaranId_key` ON `Aset`(`pengeluaranId`);

-- AddForeignKey
ALTER TABLE `Aset` ADD CONSTRAINT `Aset_pengeluaranId_fkey` FOREIGN KEY (`pengeluaranId`) REFERENCES `Pengeluaran`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

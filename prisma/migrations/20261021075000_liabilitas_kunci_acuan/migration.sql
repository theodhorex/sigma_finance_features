-- AlterTable
ALTER TABLE `Liabilitas` ADD COLUMN `kunciAcuan` CHAR(64) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Liabilitas_kunciAcuan_key` ON `Liabilitas`(`kunciAcuan`);


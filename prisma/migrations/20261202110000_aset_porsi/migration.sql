-- Tahap 69 Langkah 2: porsi aset dipakai bersama. Tabel kosong = semua aset tetap milik satu company (tidak mengubah satu jurnal pun).
CREATE TABLE `AsetPorsi` (
  `id` VARCHAR(191) NOT NULL,
  `asetId` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `persen` DECIMAL(9, 6) NOT NULL,
  UNIQUE INDEX `AsetPorsi_asetId_companyId_key`(`asetId`, `companyId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `AsetPorsi` ADD CONSTRAINT `AsetPorsi_asetId_fkey` FOREIGN KEY (`asetId`) REFERENCES `Aset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

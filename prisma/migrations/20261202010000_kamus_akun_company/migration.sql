-- Akun kamus per lini bisnis (Tahap 65 Langkah B). Tabel kosong = semua lini tetap memakai akun bersama; tidak mengubah satu jurnal pun.
CREATE TABLE `KamusAkunCompany` (
  `id` VARCHAR(191) NOT NULL,
  `kamusId` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `akunKode` VARCHAR(191) NOT NULL,
  UNIQUE INDEX `KamusAkunCompany_kamusId_companyId_key`(`kamusId`, `companyId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `KamusAkunCompany` ADD CONSTRAINT `KamusAkunCompany_kamusId_fkey` FOREIGN KEY (`kamusId`) REFERENCES `KamusKategori`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

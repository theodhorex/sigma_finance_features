-- Tahap 69 Langkah 9: ketetapan per lini dengan pewarisan. Tabel kosong = semua lini memakai nilai bawaan (tidak ada jurnal berubah).
CREATE TABLE `KetetapanLini` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `kunci` VARCHAR(191) NOT NULL,
  `nilai` VARCHAR(191) NOT NULL,
  UNIQUE INDEX `KetetapanLini_companyId_kunci_key`(`companyId`, `kunci`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

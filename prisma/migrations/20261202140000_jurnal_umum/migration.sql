-- Tahap 69 Langkah 5: Jurnal Umum = perluasan Koreksi. Koreksi lama tetap berbentuk satu debit + satu kredit dan milik PT Contoh (jurnal tidak berubah).
ALTER TABLE `Koreksi`
  ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama',
  MODIFY `akunDebitKode` VARCHAR(191) NULL,
  MODIFY `akunKreditKode` VARCHAR(191) NULL,
  MODIFY `nominal` DECIMAL(18, 2) NULL;
CREATE INDEX `Koreksi_companyId_periode_idx` ON `Koreksi`(`companyId`, `periode`);
CREATE TABLE `KoreksiBaris` (
  `id` VARCHAR(191) NOT NULL,
  `koreksiId` VARCHAR(191) NOT NULL,
  `urut` INTEGER NOT NULL DEFAULT 1,
  `akunKode` VARCHAR(191) NOT NULL,
  `debit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
  `kredit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
  `keterangan` VARCHAR(191) NULL,
  INDEX `KoreksiBaris_koreksiId_idx`(`koreksiId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `KoreksiBaris` ADD CONSTRAINT `KoreksiBaris_koreksiId_fkey` FOREIGN KEY (`koreksiId`) REFERENCES `Koreksi`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `KoreksiBaris` ADD CONSTRAINT `KoreksiBaris_akunKode_fkey` FOREIGN KEY (`akunKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;

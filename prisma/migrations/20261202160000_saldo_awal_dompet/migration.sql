-- Tahap 69 Langkah 6: saldo awal per dompet per lini. Tabel kosong = perilaku lama (dana_awal dari Ketetapan); tidak mengubah satu jurnal pun.
CREATE TABLE `SaldoAwalDompet` (
  `id` VARCHAR(191) NOT NULL,
  `rekeningId` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `saldo` DECIMAL(18, 2) NOT NULL,
  `catatan` VARCHAR(191) NULL,
  UNIQUE INDEX `SaldoAwalDompet_rekeningId_companyId_key`(`rekeningId`, `companyId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `SaldoAwalDompet` ADD CONSTRAINT `SaldoAwalDompet_rekeningId_fkey` FOREIGN KEY (`rekeningId`) REFERENCES `Rekening`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE `KasBank` (
    `id` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `jenis` ENUM('BANK', 'KAS') NOT NULL DEFAULT 'BANK',
    `urut` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `KasBank_nama_key`(`nama`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SaldoKasBank` (
    `id` VARCHAR(191) NOT NULL,
    `bulan` VARCHAR(191) NOT NULL,
    `kasBankId` VARCHAR(191) NOT NULL,
    `saldo` DECIMAL(18, 2) NOT NULL,

    UNIQUE INDEX `SaldoKasBank_bulan_kasBankId_key`(`bulan`, `kasBankId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SaldoKasBank` ADD CONSTRAINT `SaldoKasBank_kasBankId_fkey` FOREIGN KEY (`kasBankId`) REFERENCES `KasBank`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Data awal: kolom bawaan, dan saldo bank Bank Utama lama (Periode.saldoBankAkhir) disalin ke kolom "Bank Utama".
INSERT INTO `KasBank` (`id`, `nama`, `jenis`, `urut`) VALUES ('kasbank_bank_utama', 'Bank Utama', 'BANK', 1), ('kasbank_kas', 'Kas', 'KAS', 2);
INSERT INTO `SaldoKasBank` (`id`, `bulan`, `kasBankId`, `saldo`)
  SELECT CONCAT('saldo_bank_', `bulan`), `bulan`, 'kasbank_bank_utama', `saldoBankAkhir` FROM `Periode` WHERE `saldoBankAkhir` IS NOT NULL;

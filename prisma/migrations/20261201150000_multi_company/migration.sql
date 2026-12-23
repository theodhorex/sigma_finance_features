-- Multi company (V2). Semua data lama otomatis menjadi milik PT Contoh (nilai bawaan "pt-utama"), jadi angka PT Contoh tidak bergeser.

CREATE TABLE `Company` (
    `id` VARCHAR(191) NOT NULL,
    `kode` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `prefixNomor` VARCHAR(191) NOT NULL DEFAULT 'JRN',
    `urut` INTEGER NOT NULL DEFAULT 0,
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `teknis` BOOLEAN NOT NULL DEFAULT false,
    `fiturPenuh` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Company_kode_key`(`kode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `Company` (`id`, `kode`, `nama`, `prefixNomor`, `urut`, `aktif`, `teknis`, `fiturPenuh`) VALUES
  ('pt-utama', 'PT_UTAMA', 'PT Contoh', 'PTG', 1, true, false, true),
  ('store', 'STORE', 'CONTOH Store', 'STR', 2, true, false, false),
  ('robotics', 'ROBOTICS', 'CONTOH Robotics', 'ROB', 3, true, false, false),
  ('belum', 'BELUM', 'Belum Ditentukan', 'BLM', 99, true, true, false);

CREATE TABLE `PeriodeCompany` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `bulan` VARCHAR(191) NOT NULL,
    `status` ENUM('TERBUKA', 'TERKUNCI') NOT NULL DEFAULT 'TERBUKA',
    `dikunciPada` DATETIME(3) NULL,

    UNIQUE INDEX `PeriodeCompany_companyId_bulan_key`(`companyId`, `bulan`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `PeriodeCompany` ADD CONSTRAINT `PeriodeCompany_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `Jurnal` ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama';
CREATE INDEX `Jurnal_companyId_periode_idx` ON `Jurnal`(`companyId`, `periode`);
ALTER TABLE `Jurnal` ADD CONSTRAINT `Jurnal_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `Transaksi` ADD COLUMN `companyId` VARCHAR(191) NULL, ADD COLUMN `companyStatus` VARCHAR(191) NULL;
CREATE INDEX `Transaksi_companyId_idx` ON `Transaksi`(`companyId`);
ALTER TABLE `Transaksi` ADD CONSTRAINT `Transaksi_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Rekening` ADD COLUMN `mode` VARCHAR(191) NOT NULL DEFAULT 'SATU', ADD COLUMN `companyId` VARCHAR(191) NULL;
ALTER TABLE `Rekening` ADD CONSTRAINT `Rekening_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `ArsipLaporan` ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama';

UPDATE `PengaturanLaporan` SET `id` = 'pt-utama' WHERE `id` = 'utama';

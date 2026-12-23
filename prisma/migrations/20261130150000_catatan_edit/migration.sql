-- CreateTable
CREATE TABLE `CatatanTeks` (
    `id` VARCHAR(191) NOT NULL,
    `bulan` VARCHAR(191) NOT NULL,
    `kunci` VARCHAR(191) NOT NULL,
    `teks` TEXT NOT NULL,

    UNIQUE INDEX `CatatanTeks_bulan_kunci_key`(`bulan`, `kunci`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CatatanTambahan` (
    `id` VARCHAR(191) NOT NULL,
    `bulan` VARCHAR(191) NOT NULL,
    `urut` INTEGER NOT NULL DEFAULT 0,
    `judul` VARCHAR(191) NOT NULL,
    `teks` TEXT NOT NULL,

    INDEX `CatatanTambahan_bulan_idx`(`bulan`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


-- CreateTable
CREATE TABLE `PengaturanLaporan` (
    `id` VARCHAR(191) NOT NULL,
    `namaPerusahaan` VARCHAR(191) NOT NULL,
    `alamat` TEXT NOT NULL,
    `kontak` VARCHAR(191) NOT NULL,
    `kota` VARCHAR(191) NOT NULL,
    `direkturNama` VARCHAR(191) NOT NULL,
    `direkturJabatan` VARCHAR(191) NOT NULL,
    `penyusunNama` VARCHAR(191) NOT NULL,
    `penyusunJabatan` VARCHAR(191) NOT NULL,
    `logoPath` VARCHAR(191) NULL,
    `logoTipe` VARCHAR(191) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ArsipLaporan` (
    `id` VARCHAR(191) NOT NULL,
    `jenis` VARCHAR(191) NOT NULL,
    `format` VARCHAR(191) NOT NULL,
    `bulan` VARCHAR(191) NOT NULL,
    `namaFile` VARCHAR(191) NOT NULL,
    `berkasPath` VARCHAR(191) NOT NULL,
    `ukuran` INTEGER NOT NULL,
    `terkunci` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ArsipLaporan_jenis_createdAt_idx`(`jenis`, `createdAt`),
    INDEX `ArsipLaporan_bulan_idx`(`bulan`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UploadBatch` (
    `id` CHAR(36) NOT NULL,
    `filename` VARCHAR(191) NOT NULL,
    `type` ENUM('PEMASUKAN', 'PENGELUARAN', 'ASET', 'PINDAH_AKUN', 'LIABILITAS') NOT NULL,
    `status` ENUM('PENDING', 'PROCESSED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `totalRows` INTEGER NOT NULL DEFAULT 0,
    `successRows` INTEGER NOT NULL DEFAULT 0,
    `failedRows` INTEGER NOT NULL DEFAULT 0,
    `errorDetails` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `UploadBatch_createdAt_idx`(`createdAt`),
    INDEX `UploadBatch_type_status_idx`(`type`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KategoriTujuan` (
    `id` CHAR(36) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `kategoriNeraca` ENUM('ASET', 'LIABILITAS', 'EKUITAS') NOT NULL,
    `saldoNormal` ENUM('DEBIT', 'KREDIT') NOT NULL DEFAULT 'DEBIT',
    `urutan` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `isSistem` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `KategoriTujuan_nama_key`(`nama`),
    INDEX `KategoriTujuan_kategoriNeraca_urutan_idx`(`kategoriNeraca`, `urutan`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Pemasukan` (
    `id` CHAR(36) NOT NULL,
    `tanggal` DATE NOT NULL,
    `keterangan` TEXT NOT NULL,
    `noReferensi` VARCHAR(191) NULL,
    `liniBisnis` VARCHAR(191) NOT NULL,
    `akunTujuan` VARCHAR(191) NOT NULL,
    `mataUang` VARCHAR(3) NOT NULL DEFAULT 'IDR',
    `project` VARCHAR(191) NULL,
    `total` DECIMAL(18, 2) NOT NULL,
    `diterima` DECIMAL(18, 2) NOT NULL,
    `status` ENUM('LUNAS', 'BELUM_LUNAS', 'SEBAGIAN') NOT NULL DEFAULT 'LUNAS',
    `jumlahPembayaran` INTEGER NOT NULL DEFAULT 1,
    `catatan` TEXT NULL,
    `fingerprint` VARCHAR(191) NULL,
    `uploadBatchId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Pemasukan_fingerprint_key`(`fingerprint`),
    INDEX `Pemasukan_tanggal_idx`(`tanggal`),
    INDEX `Pemasukan_liniBisnis_tanggal_idx`(`liniBisnis`, `tanggal`),
    INDEX `Pemasukan_status_idx`(`status`),
    INDEX `Pemasukan_noReferensi_idx`(`noReferensi`),
    INDEX `Pemasukan_uploadBatchId_idx`(`uploadBatchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Pengeluaran` (
    `id` CHAR(36) NOT NULL,
    `tanggal` DATE NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `noReferensi` VARCHAR(191) NULL,
    `kategori` VARCHAR(191) NOT NULL,
    `sumberAkun` VARCHAR(191) NOT NULL,
    `mataUang` VARCHAR(3) NOT NULL DEFAULT 'IDR',
    `project` VARCHAR(191) NULL,
    `nominal` DECIMAL(18, 2) NOT NULL,
    `catatan` TEXT NULL,
    `fingerprint` VARCHAR(191) NULL,
    `uploadBatchId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Pengeluaran_fingerprint_key`(`fingerprint`),
    INDEX `Pengeluaran_tanggal_idx`(`tanggal`),
    INDEX `Pengeluaran_kategori_tanggal_idx`(`kategori`, `tanggal`),
    INDEX `Pengeluaran_project_idx`(`project`),
    INDEX `Pengeluaran_noReferensi_idx`(`noReferensi`),
    INDEX `Pengeluaran_uploadBatchId_idx`(`uploadBatchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Aset` (
    `id` CHAR(36) NOT NULL,
    `namaAset` VARCHAR(191) NOT NULL,
    `kode` VARCHAR(191) NULL,
    `noSeri` VARCHAR(191) NULL,
    `spesifikasi` TEXT NULL,
    `lokasi` VARCHAR(191) NULL,
    `supplier` VARCHAR(191) NULL,
    `hargaBeli` DECIMAL(18, 2) NOT NULL,
    `keterangan` TEXT NULL,
    `tahunPembelian` DATE NULL,
    `umurEkonomisThn` INTEGER NULL,
    `nilaiResidu` DECIMAL(18, 2) NULL,
    `imageUrl` VARCHAR(191) NULL,
    `uploadBatchId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Aset_kode_key`(`kode`),
    INDEX `Aset_uploadBatchId_idx`(`uploadBatchId`),
    INDEX `Aset_tahunPembelian_idx`(`tahunPembelian`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PenyusutanAset` (
    `id` CHAR(36) NOT NULL,
    `asetId` CHAR(36) NOT NULL,
    `tahun` INTEGER NOT NULL,
    `bulan` INTEGER NOT NULL,
    `nominal` DECIMAL(18, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PenyusutanAset_tahun_bulan_idx`(`tahun`, `bulan`),
    UNIQUE INDEX `PenyusutanAset_asetId_tahun_bulan_key`(`asetId`, `tahun`, `bulan`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AsetHistory` (
    `id` CHAR(36) NOT NULL,
    `asetId` CHAR(36) NOT NULL,
    `action` VARCHAR(191) NOT NULL DEFAULT 'UPDATE',
    `changes` JSON NOT NULL,
    `catatan` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AsetHistory_asetId_createdAt_idx`(`asetId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CategorizationRule` (
    `id` CHAR(36) NOT NULL,
    `keyword` VARCHAR(191) NOT NULL,
    `type` ENUM('PEMASUKAN', 'PENGELUARAN', 'ASET', 'PINDAH_AKUN', 'LIABILITAS') NOT NULL,
    `targetValue` VARCHAR(191) NOT NULL,
    `kategoriTujuanId` CHAR(36) NOT NULL,
    `logikaPerhitungan` ENUM('TIDAK_BERPENGARUH', 'MENAMBAH_KATEGORI_LAIN', 'MENGURANGI_KATEGORI_LAIN') NOT NULL DEFAULT 'TIDAK_BERPENGARUH',
    `kategoriTujuanTerdampakId` CHAR(36) NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CategorizationRule_type_isActive_priority_idx`(`type`, `isActive`, `priority`),
    INDEX `CategorizationRule_kategoriTujuanId_idx`(`kategoriTujuanId`),
    INDEX `CategorizationRule_kategoriTujuanTerdampakId_idx`(`kategoriTujuanTerdampakId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PindahAkun` (
    `id` CHAR(36) NOT NULL,
    `tanggal` DATE NOT NULL,
    `dariAkun` VARCHAR(191) NOT NULL,
    `mataUangAsal` VARCHAR(3) NOT NULL DEFAULT 'IDR',
    `keAkun` VARCHAR(191) NOT NULL,
    `mataUangTujuan` VARCHAR(3) NOT NULL DEFAULT 'IDR',
    `nominal` DECIMAL(18, 2) NOT NULL,
    `nominalTujuan` DECIMAL(18, 2) NULL,
    `catatan` TEXT NULL,
    `fingerprint` VARCHAR(191) NULL,
    `uploadBatchId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PindahAkun_fingerprint_key`(`fingerprint`),
    INDEX `PindahAkun_tanggal_idx`(`tanggal`),
    INDEX `PindahAkun_dariAkun_idx`(`dariAkun`),
    INDEX `PindahAkun_keAkun_idx`(`keAkun`),
    INDEX `PindahAkun_uploadBatchId_idx`(`uploadBatchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Liabilitas` (
    `id` CHAR(36) NOT NULL,
    `tanggal` DATE NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `kategori` VARCHAR(191) NOT NULL,
    `pihakPemberi` VARCHAR(191) NULL,
    `noReferensi` VARCHAR(191) NULL,
    `jatuhTempo` DATE NULL,
    `nominal` DECIMAL(18, 2) NOT NULL,
    `terbayar` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `bungaPersen` DECIMAL(7, 4) NULL,
    `mataUang` VARCHAR(3) NOT NULL DEFAULT 'IDR',
    `status` ENUM('LUNAS', 'BELUM_LUNAS', 'SEBAGIAN') NOT NULL DEFAULT 'BELUM_LUNAS',
    `catatan` TEXT NULL,
    `uploadBatchId` CHAR(36) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Liabilitas_tanggal_idx`(`tanggal`),
    INDEX `Liabilitas_kategori_idx`(`kategori`),
    INDEX `Liabilitas_status_jatuhTempo_idx`(`status`, `jatuhTempo`),
    INDEX `Liabilitas_uploadBatchId_idx`(`uploadBatchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JurnalNeraca` (
    `id` CHAR(36) NOT NULL,
    `grupId` CHAR(36) NOT NULL,
    `tanggal` DATE NOT NULL,
    `kategoriTujuanId` CHAR(36) NOT NULL,
    `nominal` DECIMAL(18, 2) NOT NULL,
    `posisi` ENUM('DEBIT', 'KREDIT') NOT NULL,
    `jenisEfek` ENUM('UTAMA', 'SEKUNDER') NOT NULL DEFAULT 'UTAMA',
    `sumber` ENUM('PEMASUKAN', 'PENGELUARAN', 'TRANSFER', 'LIABILITAS', 'PENYUSUTAN', 'SALDO_AWAL', 'ADJUSTMENT') NOT NULL DEFAULT 'ADJUSTMENT',
    `deskripsi` VARCHAR(191) NULL,
    `pemasukanId` CHAR(36) NULL,
    `pengeluaranId` CHAR(36) NULL,
    `pindahAkunId` CHAR(36) NULL,
    `liabilitasId` CHAR(36) NULL,
    `asetId` CHAR(36) NULL,
    `penyusutanId` CHAR(36) NULL,
    `categorizationRuleId` CHAR(36) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `JurnalNeraca_grupId_idx`(`grupId`),
    INDEX `JurnalNeraca_kategoriTujuanId_tanggal_idx`(`kategoriTujuanId`, `tanggal`),
    INDEX `JurnalNeraca_tanggal_sumber_idx`(`tanggal`, `sumber`),
    INDEX `JurnalNeraca_pemasukanId_idx`(`pemasukanId`),
    INDEX `JurnalNeraca_pengeluaranId_idx`(`pengeluaranId`),
    INDEX `JurnalNeraca_pindahAkunId_idx`(`pindahAkunId`),
    INDEX `JurnalNeraca_liabilitasId_idx`(`liabilitasId`),
    INDEX `JurnalNeraca_asetId_idx`(`asetId`),
    INDEX `JurnalNeraca_penyusutanId_idx`(`penyusutanId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Pemasukan` ADD CONSTRAINT `Pemasukan_uploadBatchId_fkey` FOREIGN KEY (`uploadBatchId`) REFERENCES `UploadBatch`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Pengeluaran` ADD CONSTRAINT `Pengeluaran_uploadBatchId_fkey` FOREIGN KEY (`uploadBatchId`) REFERENCES `UploadBatch`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Aset` ADD CONSTRAINT `Aset_uploadBatchId_fkey` FOREIGN KEY (`uploadBatchId`) REFERENCES `UploadBatch`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PenyusutanAset` ADD CONSTRAINT `PenyusutanAset_asetId_fkey` FOREIGN KEY (`asetId`) REFERENCES `Aset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AsetHistory` ADD CONSTRAINT `AsetHistory_asetId_fkey` FOREIGN KEY (`asetId`) REFERENCES `Aset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CategorizationRule` ADD CONSTRAINT `CategorizationRule_kategoriTujuanId_fkey` FOREIGN KEY (`kategoriTujuanId`) REFERENCES `KategoriTujuan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CategorizationRule` ADD CONSTRAINT `CategorizationRule_kategoriTujuanTerdampakId_fkey` FOREIGN KEY (`kategoriTujuanTerdampakId`) REFERENCES `KategoriTujuan`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PindahAkun` ADD CONSTRAINT `PindahAkun_uploadBatchId_fkey` FOREIGN KEY (`uploadBatchId`) REFERENCES `UploadBatch`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Liabilitas` ADD CONSTRAINT `Liabilitas_uploadBatchId_fkey` FOREIGN KEY (`uploadBatchId`) REFERENCES `UploadBatch`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_kategoriTujuanId_fkey` FOREIGN KEY (`kategoriTujuanId`) REFERENCES `KategoriTujuan`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_pemasukanId_fkey` FOREIGN KEY (`pemasukanId`) REFERENCES `Pemasukan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_pengeluaranId_fkey` FOREIGN KEY (`pengeluaranId`) REFERENCES `Pengeluaran`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_pindahAkunId_fkey` FOREIGN KEY (`pindahAkunId`) REFERENCES `PindahAkun`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_liabilitasId_fkey` FOREIGN KEY (`liabilitasId`) REFERENCES `Liabilitas`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_asetId_fkey` FOREIGN KEY (`asetId`) REFERENCES `Aset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_penyusutanId_fkey` FOREIGN KEY (`penyusutanId`) REFERENCES `PenyusutanAset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalNeraca` ADD CONSTRAINT `JurnalNeraca_categorizationRuleId_fkey` FOREIGN KEY (`categorizationRuleId`) REFERENCES `CategorizationRule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

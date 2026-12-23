-- Persediaan, HPP rata-rata tertimbang, nota pembelian, dan penjualan (Tahap D-E). Tabel baru saja; tidak menyentuh data lama.

CREATE TABLE `Produk` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `sku` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `tipe` VARCHAR(191) NOT NULL DEFAULT 'BELI',
    `biayaStandar` DECIMAL(18, 2) NULL,
    `satuan` VARCHAR(191) NOT NULL DEFAULT 'pcs',
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `catatan` VARCHAR(191) NULL,

    UNIQUE INDEX `Produk_companyId_sku_key`(`companyId`, `sku`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `BomItem` (
    `id` VARCHAR(191) NOT NULL,
    `produkId` VARCHAR(191) NOT NULL,
    `bahanId` VARCHAR(191) NOT NULL,
    `qty` DECIMAL(18, 4) NOT NULL,

    UNIQUE INDEX `BomItem_produkId_bahanId_key`(`produkId`, `bahanId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `NotaPembelian` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `tanggal` DATE NOT NULL,
    `nomor` VARCHAR(191) NOT NULL,
    `pemasok` VARCHAR(191) NULL,
    `totalNota` DECIMAL(18, 2) NOT NULL,
    `transaksiId` VARCHAR(191) NULL,
    `catatan` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `NotaPembelian_companyId_nomor_key`(`companyId`, `nomor`),
    UNIQUE INDEX `NotaPembelian_transaksiId_key`(`transaksiId`),
    INDEX `NotaPembelian_tanggal_idx`(`tanggal`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `NotaBaris` (
    `id` VARCHAR(191) NOT NULL,
    `notaId` VARCHAR(191) NOT NULL,
    `jenis` VARCHAR(191) NOT NULL,
    `produkId` VARCHAR(191) NULL,
    `uraian` VARCHAR(191) NOT NULL,
    `qty` DECIMAL(18, 4) NULL,
    `harga` DECIMAL(18, 2) NOT NULL,
    `jumlah` DECIMAL(18, 2) NOT NULL,

    INDEX `NotaBaris_notaId_idx`(`notaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PenjualanBaris` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `tanggal` DATE NOT NULL,
    `noPesanan` VARCHAR(191) NULL,
    `channel` VARCHAR(191) NULL,
    `produkId` VARCHAR(191) NULL,
    `skuMentah` VARCHAR(191) NOT NULL,
    `namaMentah` VARCHAR(191) NULL,
    `qty` DECIMAL(18, 4) NOT NULL,
    `hargaSatuan` DECIMAL(18, 2) NOT NULL,
    `jumlah` DECIMAL(18, 2) NOT NULL,
    `batch` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PenjualanBaris_companyId_tanggal_idx`(`companyId`, `tanggal`),
    INDEX `PenjualanBaris_batch_idx`(`batch`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Pemetaan kolom tersimpan untuk pembaca Excel fleksibel: dikenali dari "sidik jari" judul kolom berkas.
CREATE TABLE `PemetaanKolom` (
    `id` VARCHAR(191) NOT NULL,
    `jenis` VARCHAR(191) NOT NULL,
    `sidik` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NULL,
    `peta` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PemetaanKolom_jenis_sidik_key`(`jenis`, `sidik`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Produk` ADD CONSTRAINT `Produk_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `BomItem` ADD CONSTRAINT `BomItem_produkId_fkey` FOREIGN KEY (`produkId`) REFERENCES `Produk`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `BomItem` ADD CONSTRAINT `BomItem_bahanId_fkey` FOREIGN KEY (`bahanId`) REFERENCES `Produk`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `NotaPembelian` ADD CONSTRAINT `NotaPembelian_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `NotaPembelian` ADD CONSTRAINT `NotaPembelian_transaksiId_fkey` FOREIGN KEY (`transaksiId`) REFERENCES `Transaksi`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `NotaBaris` ADD CONSTRAINT `NotaBaris_notaId_fkey` FOREIGN KEY (`notaId`) REFERENCES `NotaPembelian`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `NotaBaris` ADD CONSTRAINT `NotaBaris_produkId_fkey` FOREIGN KEY (`produkId`) REFERENCES `Produk`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `PenjualanBaris` ADD CONSTRAINT `PenjualanBaris_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `PenjualanBaris` ADD CONSTRAINT `PenjualanBaris_produkId_fkey` FOREIGN KEY (`produkId`) REFERENCES `Produk`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

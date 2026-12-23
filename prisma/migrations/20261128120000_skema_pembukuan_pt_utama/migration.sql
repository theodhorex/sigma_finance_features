-- Hapus data dummy lama sebelum tabel diganti (disetujui Van, Tahap 47 no. 2).
-- Urutan: anak dulu, supaya kolom wajib baru di ImportBatch (arah) bisa ditambahkan pada tabel kosong.
DELETE FROM `JournalEntry`;
DELETE FROM `ImportRow`;
DELETE FROM `ImportBatch`;

-- DropForeignKey
ALTER TABLE `MappingRule` DROP FOREIGN KEY `MappingRule_accountId_fkey`;

-- DropForeignKey
ALTER TABLE `ImportRow` DROP FOREIGN KEY `ImportRow_importBatchId_fkey`;

-- DropForeignKey
ALTER TABLE `JournalEntry` DROP FOREIGN KEY `JournalEntry_debitAccountId_fkey`;

-- DropForeignKey
ALTER TABLE `JournalEntry` DROP FOREIGN KEY `JournalEntry_kreditAccountId_fkey`;

-- DropForeignKey
ALTER TABLE `JournalEntry` DROP FOREIGN KEY `JournalEntry_importBatchId_fkey`;

-- AlterTable
ALTER TABLE `ImportBatch` DROP COLUMN `entitas`,
    DROP COLUMN `kategori`,
    ADD COLUMN `arah` ENUM('MASUK', 'KELUAR', 'PINDAH') NOT NULL,
    ADD COLUMN `hashBerkas` VARCHAR(191) NULL,
    ADD COLUMN `periode` VARCHAR(191) NULL;

-- DropTable
DROP TABLE `Account`;

-- DropTable
DROP TABLE `MappingRule`;

-- DropTable
DROP TABLE `ImportRow`;

-- DropTable
DROP TABLE `JournalEntry`;

-- CreateTable
CREATE TABLE `Akun` (
    `id` VARCHAR(191) NOT NULL,
    `kode` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `kelompok` ENUM('ASET', 'LIABILITAS', 'EKUITAS', 'PENDAPATAN', 'HPP', 'BEBAN', 'PENDAPATAN_LAIN') NOT NULL,
    `normalBalance` ENUM('DEBIT', 'KREDIT') NOT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Akun_kode_key`(`kode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Rekening` (
    `id` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `pemilik` ENUM('PT_UTAMA', 'REKENING_LAIN', 'AKUN_LAIN') NOT NULL,
    `akunKode` VARCHAR(191) NULL,
    `catatan` TEXT NULL,

    UNIQUE INDEX `Rekening_nama_key`(`nama`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KamusKategori` (
    `id` VARCHAR(191) NOT NULL,
    `arah` ENUM('MASUK', 'KELUAR', 'PINDAH') NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `akunKode` VARCHAR(191) NULL,
    `jenis` VARCHAR(191) NULL,
    `dicatat` BOOLEAN NOT NULL DEFAULT true,
    `kategoriAset` BOOLEAN NOT NULL DEFAULT false,
    `catatan` TEXT NULL,

    UNIQUE INDEX `KamusKategori_arah_nama_key`(`arah`, `nama`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AturanPengecualian` (
    `id` VARCHAR(191) NOT NULL,
    `kataKunci` VARCHAR(191) NOT NULL,
    `kategori` VARCHAR(191) NOT NULL DEFAULT '*',
    `hanyaTanpaProyek` BOOLEAN NOT NULL DEFAULT false,
    `tindakan` ENUM('TIDAK_INPUT', 'AKUN') NOT NULL DEFAULT 'TIDAK_INPUT',
    `akunKode` VARCHAR(191) NULL,
    `alasan` VARCHAR(191) NOT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    INDEX `AturanPengecualian_kataKunci_idx`(`kataKunci`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AliasProyek` (
    `id` VARCHAR(191) NOT NULL,
    `alias` VARCHAR(191) NOT NULL,
    `namaBaku` VARCHAR(191) NOT NULL,
    `catatan` VARCHAR(191) NULL,

    UNIQUE INDEX `AliasProyek_alias_key`(`alias`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JenisTransaksiBank` (
    `id` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `arah` ENUM('MASUK', 'KELUAR', 'PINDAH') NOT NULL,
    `akunLawanKode` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `JenisTransaksiBank_nama_key`(`nama`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Ketetapan` (
    `kunci` VARCHAR(191) NOT NULL,
    `nilai` VARCHAR(191) NOT NULL,
    `keterangan` TEXT NULL,

    PRIMARY KEY (`kunci`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SaldoAwal` (
    `id` VARCHAR(191) NOT NULL,
    `tanggal` DATE NOT NULL,
    `akunKode` VARCHAR(191) NOT NULL,
    `saldo` DECIMAL(18, 2) NOT NULL,

    UNIQUE INDEX `SaldoAwal_tanggal_akunKode_key`(`tanggal`, `akunKode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SaldoAwalProyek` (
    `id` VARCHAR(191) NOT NULL,
    `proyekId` VARCHAR(191) NOT NULL,
    `pdpAwal` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `umAwal` DECIMAL(18, 2) NOT NULL DEFAULT 0,

    UNIQUE INDEX `SaldoAwalProyek_proyekId_key`(`proyekId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Periode` (
    `bulan` VARCHAR(191) NOT NULL,
    `status` ENUM('TERBUKA', 'TERKUNCI') NOT NULL DEFAULT 'TERBUKA',
    `saldoBankAkhir` DECIMAL(18, 2) NULL,
    `dikunciPada` DATETIME(3) NULL,

    PRIMARY KEY (`bulan`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Transaksi` (
    `id` VARCHAR(191) NOT NULL,
    `batchId` VARCHAR(191) NOT NULL,
    `baris` INTEGER NOT NULL,
    `tanggal` DATE NOT NULL,
    `arah` ENUM('MASUK', 'KELUAR', 'PINDAH') NOT NULL,
    `uraian` VARCHAR(191) NOT NULL,
    `kategori` VARCHAR(191) NULL,
    `rekening` VARCHAR(191) NOT NULL,
    `rekeningKe` VARCHAR(191) NULL,
    `mataUang` VARCHAR(191) NOT NULL DEFAULT 'IDR',
    `projectMentah` VARCHAR(191) NULL,
    `projectBaku` VARCHAR(191) NULL,
    `proyekId` VARCHAR(191) NULL,
    `nominal` DECIMAL(18, 2) NOT NULL,
    `totalTagihan` DECIMAL(18, 2) NULL,
    `statusSigma` VARCHAR(191) NULL,
    `catatan` TEXT NULL,
    `pemilikRekening` ENUM('PT_UTAMA', 'REKENING_LAIN', 'AKUN_LAIN') NULL,
    `keputusan` ENUM('INPUT', 'TIDAK_INPUT', 'REVIEW') NULL,
    `alasan` VARCHAR(191) NULL,
    `akunDebitKode` VARCHAR(191) NULL,
    `akunKreditKode` VARCHAR(191) NULL,
    `dipilihManual` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Transaksi_tanggal_idx`(`tanggal`),
    INDEX `Transaksi_arah_keputusan_idx`(`arah`, `keputusan`),
    INDEX `Transaksi_batchId_idx`(`batchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Proyek` (
    `id` VARCHAR(191) NOT NULL,
    `nomor` INTEGER NULL,
    `nama` VARCHAR(191) NOT NULL,
    `klien` VARCHAR(191) NULL,
    `atasNama` ENUM('PT_UTAMA', 'PERORANGAN') NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `harga` DECIMAL(18, 2) NOT NULL,
    `hargaTermasukPpn` BOOLEAN NOT NULL DEFAULT false,
    `dppManual` DECIMAL(18, 2) NULL,
    `tanggalMulai` DATE NULL,
    `tanggalSelesai` DATE NULL,
    `tanggalPelunasan` DATE NULL,
    `catatan` TEXT NULL,

    UNIQUE INDEX `Proyek_nama_key`(`nama`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Faktur` (
    `id` VARCHAR(191) NOT NULL,
    `jenis` ENUM('KELUARAN', 'MASUKAN') NOT NULL,
    `nomor` VARCHAR(191) NOT NULL,
    `tanggal` DATE NOT NULL,
    `masaPajak` VARCHAR(191) NOT NULL,
    `pihak` VARCHAR(191) NOT NULL,
    `proyekId` VARCHAR(191) NULL,
    `dpp` DECIMAL(18, 2) NOT NULL,
    `ppn` DECIMAL(18, 2) NOT NULL,
    `kode` VARCHAR(191) NULL,
    `dibayarDari` VARCHAR(191) NULL,
    `catatan` TEXT NULL,

    INDEX `Faktur_masaPajak_idx`(`masaPajak`),
    UNIQUE INDEX `Faktur_jenis_nomor_key`(`jenis`, `nomor`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Aset` (
    `id` VARCHAR(191) NOT NULL,
    `kode` VARCHAR(191) NULL,
    `nama` VARCHAR(191) NOT NULL,
    `kategori` VARCHAR(191) NULL,
    `lokasi` VARCHAR(191) NULL,
    `tanggalPerolehan` DATE NOT NULL,
    `harga` DECIMAL(18, 2) NOT NULL,
    `umurBulan` INTEGER NOT NULL DEFAULT 60,
    `nilaiResidu` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `sumber` ENUM('AWAL', 'OTOMATIS') NOT NULL,
    `transaksiId` VARCHAR(191) NULL,
    `catatan` TEXT NULL,

    UNIQUE INDEX `Aset_transaksiId_key`(`transaksiId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Koreksi` (
    `id` VARCHAR(191) NOT NULL,
    `tanggal` DATE NOT NULL,
    `periode` VARCHAR(191) NOT NULL,
    `uraian` VARCHAR(191) NOT NULL,
    `akunDebitKode` VARCHAR(191) NOT NULL,
    `akunKreditKode` VARCHAR(191) NOT NULL,
    `nominal` DECIMAL(18, 2) NOT NULL,
    `alasan` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Koreksi_periode_idx`(`periode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Jurnal` (
    `id` VARCHAR(191) NOT NULL,
    `periode` VARCHAR(191) NOT NULL,
    `nomor` VARCHAR(191) NOT NULL,
    `tanggal` DATE NOT NULL,
    `uraian` VARCHAR(191) NOT NULL,
    `sumber` ENUM('PEMASUKAN', 'PENGELUARAN', 'PINDAH_AKUN', 'FAKTUR_KELUARAN', 'FAKTUR_MASUKAN', 'KOREKSI', 'OTOMATIS', 'SALDO_AWAL') NOT NULL,
    `sumberId` VARCHAR(191) NULL,
    `dibekukan` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Jurnal_periode_sumber_idx`(`periode`, `sumber`),
    INDEX `Jurnal_tanggal_idx`(`tanggal`),
    UNIQUE INDEX `Jurnal_periode_nomor_key`(`periode`, `nomor`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `JurnalBaris` (
    `id` VARCHAR(191) NOT NULL,
    `jurnalId` VARCHAR(191) NOT NULL,
    `urut` INTEGER NOT NULL DEFAULT 1,
    `akunKode` VARCHAR(191) NOT NULL,
    `debit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `kredit` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `proyekId` VARCHAR(191) NULL,

    INDEX `JurnalBaris_akunKode_idx`(`akunKode`),
    INDEX `JurnalBaris_proyekId_idx`(`proyekId`),
    INDEX `JurnalBaris_jurnalId_idx`(`jurnalId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `ImportBatch_hashBerkas_key` ON `ImportBatch`(`hashBerkas`);

-- AddForeignKey
ALTER TABLE `Rekening` ADD CONSTRAINT `Rekening_akunKode_fkey` FOREIGN KEY (`akunKode`) REFERENCES `Akun`(`kode`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KamusKategori` ADD CONSTRAINT `KamusKategori_akunKode_fkey` FOREIGN KEY (`akunKode`) REFERENCES `Akun`(`kode`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AturanPengecualian` ADD CONSTRAINT `AturanPengecualian_akunKode_fkey` FOREIGN KEY (`akunKode`) REFERENCES `Akun`(`kode`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JenisTransaksiBank` ADD CONSTRAINT `JenisTransaksiBank_akunLawanKode_fkey` FOREIGN KEY (`akunLawanKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SaldoAwal` ADD CONSTRAINT `SaldoAwal_akunKode_fkey` FOREIGN KEY (`akunKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SaldoAwalProyek` ADD CONSTRAINT `SaldoAwalProyek_proyekId_fkey` FOREIGN KEY (`proyekId`) REFERENCES `Proyek`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Transaksi` ADD CONSTRAINT `Transaksi_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `ImportBatch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Transaksi` ADD CONSTRAINT `Transaksi_proyekId_fkey` FOREIGN KEY (`proyekId`) REFERENCES `Proyek`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Transaksi` ADD CONSTRAINT `Transaksi_akunDebitKode_fkey` FOREIGN KEY (`akunDebitKode`) REFERENCES `Akun`(`kode`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Transaksi` ADD CONSTRAINT `Transaksi_akunKreditKode_fkey` FOREIGN KEY (`akunKreditKode`) REFERENCES `Akun`(`kode`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Faktur` ADD CONSTRAINT `Faktur_proyekId_fkey` FOREIGN KEY (`proyekId`) REFERENCES `Proyek`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Aset` ADD CONSTRAINT `Aset_transaksiId_fkey` FOREIGN KEY (`transaksiId`) REFERENCES `Transaksi`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Koreksi` ADD CONSTRAINT `Koreksi_akunDebitKode_fkey` FOREIGN KEY (`akunDebitKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Koreksi` ADD CONSTRAINT `Koreksi_akunKreditKode_fkey` FOREIGN KEY (`akunKreditKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalBaris` ADD CONSTRAINT `JurnalBaris_jurnalId_fkey` FOREIGN KEY (`jurnalId`) REFERENCES `Jurnal`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalBaris` ADD CONSTRAINT `JurnalBaris_akunKode_fkey` FOREIGN KEY (`akunKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JurnalBaris` ADD CONSTRAINT `JurnalBaris_proyekId_fkey` FOREIGN KEY (`proyekId`) REFERENCES `Proyek`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


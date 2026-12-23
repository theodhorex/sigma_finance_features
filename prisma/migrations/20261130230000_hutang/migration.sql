-- AlterTable
ALTER TABLE `Jurnal` MODIFY `sumber` ENUM('PEMASUKAN', 'PENGELUARAN', 'PINDAH_AKUN', 'FAKTUR_KELUARAN', 'FAKTUR_MASUKAN', 'KOREKSI', 'OTOMATIS', 'SALDO_AWAL', 'HUTANG') NOT NULL;

-- AlterTable
ALTER TABLE `Transaksi` ADD COLUMN `hutangJenis` ENUM('PINJAMAN', 'PEMBAYARAN') NULL,
    ADD COLUMN `hutangKata` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `KataKunciHutang` (
    `id` VARCHAR(191) NOT NULL,
    `kataKunci` VARCHAR(191) NOT NULL,
    `jenis` ENUM('PINJAMAN', 'PEMBAYARAN') NOT NULL,
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `catatan` TEXT NULL,

    UNIQUE INDEX `KataKunciHutang_kataKunci_jenis_key`(`kataKunci`, `jenis`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `HutangManual` (
    `id` VARCHAR(191) NOT NULL,
    `jenis` ENUM('PINJAMAN', 'PEMBAYARAN') NOT NULL,
    `tanggal` DATE NOT NULL,
    `pihak` VARCHAR(191) NOT NULL,
    `uraian` VARCHAR(191) NOT NULL,
    `jumlah` DECIMAL(18, 2) NOT NULL,
    `akunLawanKode` VARCHAR(191) NOT NULL,
    `jatuhTempo` DATE NULL,
    `catatan` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `HutangManual_tanggal_idx`(`tanggal`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `HutangManual` ADD CONSTRAINT `HutangManual_akunLawanKode_fkey` FOREIGN KEY (`akunLawanKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Kata kunci hutang bawaan (bisa diubah di Pengaturan > Kata Kunci Hutang)
INSERT INTO `KataKunciHutang` (`id`, `kataKunci`, `jenis`, `aktif`) VALUES
  ('hk_01', 'pendapatan hutang', 'PINJAMAN', 1),
  ('hk_02', 'pendapatan utang', 'PINJAMAN', 1),
  ('hk_03', 'pendapatan pinjaman', 'PINJAMAN', 1),
  ('hk_04', 'penerimaan pinjaman', 'PINJAMAN', 1),
  ('hk_05', 'terima pinjaman', 'PINJAMAN', 1),
  ('hk_06', 'pinjaman', 'PINJAMAN', 1),
  ('hk_07', 'pembayaran hutang', 'PEMBAYARAN', 1),
  ('hk_08', 'bayar hutang', 'PEMBAYARAN', 1),
  ('hk_09', 'pembayaran utang', 'PEMBAYARAN', 1),
  ('hk_10', 'bayar utang', 'PEMBAYARAN', 1),
  ('hk_11', 'pembayaran pinjaman', 'PEMBAYARAN', 1),
  ('hk_12', 'bayar pinjaman', 'PEMBAYARAN', 1),
  ('hk_13', 'pelunasan hutang', 'PEMBAYARAN', 1),
  ('hk_14', 'pelunasan utang', 'PEMBAYARAN', 1),
  ('hk_15', 'pelunasan pinjaman', 'PEMBAYARAN', 1),
  ('hk_16', 'angsuran pinjaman', 'PEMBAYARAN', 1),
  ('hk_17', 'cicilan pinjaman', 'PEMBAYARAN', 1);

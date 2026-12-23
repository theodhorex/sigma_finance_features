-- V3: sistem umum. Bagian 1 skema, bagian 2 peningkatan data (pemasangan lama) atau pembersihan (pemasangan baru).
-- DropIndex
DROP INDEX `CatatanTeks_bulan_kunci_key` ON `CatatanTeks`;

-- AlterTable
ALTER TABLE `CatatanTambahan` ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama';

-- AlterTable
ALTER TABLE `CatatanTeks` ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama';

-- AlterTable
ALTER TABLE `Company` ADD COLUMN `awalanKategori` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `entitasPelapor` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `fiturAset` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `fiturHutang` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `fiturPersediaan` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `fiturPpn` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `fiturProyek` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `ikutAlokasi` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `kataRefund` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `penampungRefund` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `selaluDicatat` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `utama` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `Jurnal` ADD COLUMN `alokasi` VARCHAR(191) NULL,
    MODIFY `sumber` ENUM('PEMASUKAN', 'PENGELUARAN', 'PINDAH_AKUN', 'FAKTUR_KELUARAN', 'FAKTUR_MASUKAN', 'KOREKSI', 'OTOMATIS', 'SALDO_AWAL', 'HUTANG', 'TUTUP_BUKU') NOT NULL;

-- AlterTable
ALTER TABLE `KamusKategori` ADD COLUMN `aturanId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `PeranAkun` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL DEFAULT '',
    `peran` VARCHAR(191) NOT NULL,
    `akunKode` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `PeranAkun_companyId_peran_key`(`companyId`, `peran`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Pengguna` (
    `id` VARCHAR(191) NOT NULL,
    `username` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `sandiHash` VARCHAR(191) NOT NULL,
    `peran` VARCHAR(191) NOT NULL DEFAULT 'PENCATAT',
    `aktif` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Pengguna_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Sesi` (
    `id` VARCHAR(191) NOT NULL,
    `penggunaId` VARCHAR(191) NOT NULL,
    `kedaluwarsa` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LogPerubahan` (
    `id` VARCHAR(191) NOT NULL,
    `waktu` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `username` VARCHAR(191) NOT NULL,
    `metode` VARCHAR(191) NOT NULL,
    `jalur` VARCHAR(191) NOT NULL,

    INDEX `LogPerubahan_waktu_idx`(`waktu`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AturanAlokasi` (
    `id` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `dasar` VARCHAR(191) NOT NULL DEFAULT 'PERSEN',
    `mulai` VARCHAR(191) NOT NULL DEFAULT '',
    `aktif` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `AturanAlokasi_nama_key`(`nama`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AlokasiPorsi` (
    `id` VARCHAR(191) NOT NULL,
    `aturanId` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `persen` DECIMAL(9, 6) NOT NULL DEFAULT 0,
    `urut` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `AlokasiPorsi_aturanId_companyId_key`(`aturanId`, `companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Sewa` (
    `id` VARCHAR(191) NOT NULL,
    `nama` VARCHAR(191) NOT NULL,
    `mulai` VARCHAR(191) NOT NULL,
    `bulan` INTEGER NOT NULL,
    `total` DECIMAL(18, 2) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `aturanId` VARCHAR(191) NULL,
    `catatan` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TutupBuku` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `tahun` INTEGER NOT NULL,
    `laba` DECIMAL(18, 2) NOT NULL,
    `oleh` VARCHAR(191) NOT NULL DEFAULT '',
    `dibuatPada` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `TutupBuku_companyId_tahun_key`(`companyId`, `tahun`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `CatatanTeks_companyId_bulan_kunci_key` ON `CatatanTeks`(`companyId`, `bulan`, `kunci`);

-- AddForeignKey
ALTER TABLE `KamusKategori` ADD CONSTRAINT `KamusKategori_aturanId_fkey` FOREIGN KEY (`aturanId`) REFERENCES `AturanAlokasi`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PeranAkun` ADD CONSTRAINT `PeranAkun_akunKode_fkey` FOREIGN KEY (`akunKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Sesi` ADD CONSTRAINT `Sesi_penggunaId_fkey` FOREIGN KEY (`penggunaId`) REFERENCES `Pengguna`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AlokasiPorsi` ADD CONSTRAINT `AlokasiPorsi_aturanId_fkey` FOREIGN KEY (`aturanId`) REFERENCES `AturanAlokasi`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Sewa` ADD CONSTRAINT `Sewa_aturanId_fkey` FOREIGN KEY (`aturanId`) REFERENCES `AturanAlokasi`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE `JurnalBaris` ADD COLUMN `alokasi` DECIMAL(18, 2) NOT NULL DEFAULT 0;
ALTER TABLE `Sewa` ADD COLUMN `akunBayar` VARCHAR(191) NULL;
ALTER TABLE `Koreksi` ADD COLUMN `aturanId` VARCHAR(191) NULL;

-- ------------------------------------------------------------------ bagian 2: data
-- Pemasangan BARU = belum ada kamus dan rekening. Semua isian contoh dari migrasi lama dibuang supaya mulai kosong.
SET @baru := (SELECT IF((SELECT COUNT(*) FROM `KamusKategori`) = 0 AND (SELECT COUNT(*) FROM `Rekening`) = 0, 1, 0));
DELETE FROM `SaldoKasBank` WHERE @baru = 1;
DELETE FROM `KasBank` WHERE @baru = 1;
DELETE FROM `KataKunciHutang` WHERE @baru = 1;
DELETE FROM `PengaturanLaporan` WHERE @baru = 1;
DELETE FROM `Company` WHERE @baru = 1 AND `teknis` = false;
DELETE FROM `Akun` WHERE @baru = 1;
UPDATE `Company` SET `nama` = 'Belum Ditentukan' WHERE `id` = 'belum';

-- Pemasangan lama: perilaku yang dulu tertulis di kode menjadi isian.
UPDATE `Company` SET `utama` = true, `entitasPelapor` = true WHERE `id` = 'pt-utama';
UPDATE `Company` SET `awalanKategori` = '[Store]', `kataRefund` = 'store,toko,laci,shopee' WHERE `id` = 'store';
UPDATE `Company` SET `awalanKategori` = '[Robotics]', `penampungRefund` = true WHERE `id` = 'robotics';
UPDATE `Company` SET `ikutAlokasi` = false WHERE `id` IN ('pt-utama', 'belum');
UPDATE `Company` SET `fiturPersediaan` = false WHERE `id` = 'pt-utama';

INSERT IGNORE INTO `Ketetapan` (`kunci`, `nilai`, `keterangan`) VALUES
  ('kategori_refund', 'refund / pengembalian dana|pengembalian dana', 'Nama kategori refund (dipisah |); lininya ditentukan kata penanda lini'),
  ('kategori_retur', 'refund / pengembalian dana', 'Pemasukan berkategori ini mengurangi penjualan (retur)'),
  ('kata_deposito', 'deposito', 'Uraian refund yang memuat kata ini bukan retur penjualan'),
  ('kata_tidak_dicatat_semua_lini', IF(@baru = 1, '1', '0'), 'Kata kunci tidak Dicatat: 1 = berlaku di semua lini yang dicentang, 0 = hanya lini utama'),
  ('batas_aset', '500000', 'Batas kapitalisasi aset'),
  ('umur_bulan', '60', 'Umur bawaan aset (bulan)'),
  ('ppn_efektif', '0.11', 'Tarif PPN efektif'),
  ('kurs_usd', '16500', 'Kurs USD'),
  ('kas_tunai', '0', 'Kas tunai lini utama'),
  ('dana_awal', '0', 'Dana lini utama di rekening bersama pada awal pembukuan'),
  ('konsep_dompet', '0', 'Konsep dompet');

-- Peran akun: diisi hanya bila akunnya memang ada (pemasangan lama).
INSERT IGNORE INTO `PeranAkun` (`id`, `companyId`, `peran`, `akunKode`)
SELECT CONCAT('pr-', x.peran), '', x.peran, x.kode FROM (
  SELECT 'KAS' AS peran, '1-1300' AS kode UNION ALL SELECT 'PIUTANG', '1-2100' UNION ALL SELECT 'PIUTANG_LAIN', '1-2300'
  UNION ALL SELECT 'PERSEDIAAN', '1-1400' UNION ALL SELECT 'PDP', '1-3300' UNION ALL SELECT 'SEWA_DIMUKA', '1-4300'
  UNION ALL SELECT 'ASET_TETAP', '1-5000' UNION ALL SELECT 'AKUM_SUSUT', '1-5900' UNION ALL SELECT 'TUNGGU_KELUAR', '1-9900'
  UNION ALL SELECT 'TUNGGU_MASUK', '2-9900' UNION ALL SELECT 'UTANG_PINJAMAN', '2-1200' UNION ALL SELECT 'UANG_MUKA', '2-1400'
  UNION ALL SELECT 'UTANG_PPN', '2-1500' UNION ALL SELECT 'MODAL_DISETOR', '3-1100' UNION ALL SELECT 'MODAL_PEMILIK', '3-1200'
  UNION ALL SELECT 'LABA_DITAHAN', '3-2100' UNION ALL SELECT 'LAWAN_SALDO_AWAL', '3-3100' UNION ALL SELECT 'PENDAPATAN_PROYEK', '4-1100'
  UNION ALL SELECT 'PENJUALAN', '4-2100' UNION ALL SELECT 'RETUR', '4-2900' UNION ALL SELECT 'PENDAPATAN_LAIN', '4-9900'
  UNION ALL SELECT 'HPP_PROYEK', '5-1100' UNION ALL SELECT 'HPP_PENJUALAN', '5-2100' UNION ALL SELECT 'PERLENGKAPAN', '6-1500'
  UNION ALL SELECT 'BEBAN_SEWA', '6-1700' UNION ALL SELECT 'BEBAN_SUSUT', '6-2300' UNION ALL SELECT 'BEBAN_PAJAK', '6-2400'
) x JOIN `Akun` a ON a.`kode` = x.kode;
INSERT IGNORE INTO `PeranAkun` (`id`, `companyId`, `peran`, `akunKode`)
SELECT 'pr-KAS-utama', c.`id`, 'KAS', a.`kode` FROM `Company` c JOIN `Akun` a ON a.`kode` = '1-1200' WHERE c.`id` = 'pt-utama';

-- Satu tabel saldo awal (positif = sisi normal akun) dan satu tabel kunci bulan untuk semua lini.
INSERT IGNORE INTO `SaldoAwalCompany` (`id`, `companyId`, `bulan`, `akunKode`, `saldo`)
SELECT CONCAT('sa-', s.`id`), c.`id`, DATE_FORMAT(DATE_ADD(s.`tanggal`, INTERVAL 1 DAY), '%Y-%m'), s.`akunKode`,
       IF(a.`normalBalance` = 'DEBIT', s.`saldo`, -s.`saldo`)
FROM `SaldoAwal` s JOIN `Akun` a ON a.`kode` = s.`akunKode` JOIN `Company` c ON c.`utama` = true;
INSERT IGNORE INTO `PeriodeCompany` (`id`, `companyId`, `bulan`, `status`, `dikunciPada`)
SELECT CONCAT('pu-', p.`bulan`), c.`id`, p.`bulan`, p.`status`, p.`dikunciPada` FROM `Periode` p JOIN `Company` c ON c.`utama` = true;

-- Sewa: tiga ketetapan lama menjadi satu baris daftar kontrak.
INSERT IGNORE INTO `Sewa` (`id`, `nama`, `mulai`, `bulan`, `total`, `companyId`)
SELECT 'sewa-lama', 'kantor', LEFT(m.`nilai`, 7), CAST(b.`nilai` AS UNSIGNED), CAST(t.`nilai` AS DECIMAL(18,2)), c.`id`
FROM `Ketetapan` m JOIN `Ketetapan` b ON b.`kunci` = 'sewa_bulan' JOIN `Ketetapan` t ON t.`kunci` = 'sewa_total' JOIN `Company` c ON c.`utama` = true
WHERE m.`kunci` = 'sewa_mulai' AND CAST(b.`nilai` AS UNSIGNED) > 0 AND CAST(t.`nilai` AS DECIMAL(18,2)) > 0;

UPDATE `Transaksi` SET `companyStatus` = 'UTAMA' WHERE `companyStatus` = 'PT_UTAMA';

-- Nama pemilik "PT_UTAMA" menjadi "UTAMA" (lini utama).
ALTER TABLE `Rekening` MODIFY `pemilik` ENUM('PT_UTAMA','UTAMA','REKENING_LAIN','AKUN_LAIN') NOT NULL;
UPDATE `Rekening` SET `pemilik` = 'UTAMA' WHERE `pemilik` = 'PT_UTAMA';
ALTER TABLE `Rekening` MODIFY `pemilik` ENUM('UTAMA','REKENING_LAIN','AKUN_LAIN') NOT NULL;
ALTER TABLE `Transaksi` MODIFY `pemilikRekening` ENUM('PT_UTAMA','UTAMA','REKENING_LAIN','AKUN_LAIN') NULL;
UPDATE `Transaksi` SET `pemilikRekening` = 'UTAMA' WHERE `pemilikRekening` = 'PT_UTAMA';
ALTER TABLE `Transaksi` MODIFY `pemilikRekening` ENUM('UTAMA','REKENING_LAIN','AKUN_LAIN') NULL;
ALTER TABLE `Proyek` MODIFY `atasNama` ENUM('PT_UTAMA','UTAMA','PERORANGAN') NOT NULL;
UPDATE `Proyek` SET `atasNama` = 'UTAMA' WHERE `atasNama` = 'PT_UTAMA';
ALTER TABLE `Proyek` MODIFY `atasNama` ENUM('UTAMA','PERORANGAN') NOT NULL;


-- Data templat pemasangan lama (BUKAN bagian mesin): narasi CALK dan identitas laporan lini utama yang dulu tertulis di kode.
INSERT IGNORE INTO `CatatanTeks` (`id`, `companyId`, `bulan`, `kunci`, `teks`)
SELECT 'tpl-umum.pembuka', c.`id`, '*', 'umum.pembuka', 'PT Contoh Sejahtera (PT Contoh) menyajikan laporan keuangan periode {bulan} dalam Rupiah.' FROM `Company` c WHERE c.`id` = 'pt-utama' AND @baru = 0;
INSERT IGNORE INTO `CatatanTeks` (`id`, `companyId`, `bulan`, `kunci`, `teks`)
SELECT 'tpl-umum.tahap_awal', c.`id`, '*', 'umum.tahap_awal', 'Periode 26 Maret sampai 31 Mei 2026 merupakan tahap awal pendirian dan persiapan operasional, yaitu pengurusan legalitas dan perpajakan, pembukaan rekening perusahaan, penyerahan aset usaha kepada perusahaan, serta penyiapan sistem pencatatan keuangan. Kegiatan usaha pada tahap ini masih berskala terbatas dan beralih secara bertahap ke PT Contoh.' FROM `Company` c WHERE c.`id` = 'pt-utama' AND @baru = 0;
INSERT IGNORE INTO `CatatanTeks` (`id`, `companyId`, `bulan`, `kunci`, `teks`)
SELECT 'tpl-umum.awal_operasional', c.`id`, '*', 'umum.awal_operasional', 'PT Contoh menetapkan 1 Juni 2026 sebagai awal periode operasional penuh dan awal pencatatan rinci per transaksi, setelah sistem pencatatan dan dokumen pendukung perusahaan siap digunakan.' FROM `Company` c WHERE c.`id` = 'pt-utama' AND @baru = 0;
INSERT IGNORE INTO `CatatanTeks` (`id`, `companyId`, `bulan`, `kunci`, `teks`)
SELECT 'tpl-umum.saldo_awal', c.`id`, '*', 'umum.saldo_awal', 'Posisi keuangan per 31 Mei 2026 disajikan sebagai saldo awal 1 Juni 2026, yang merangkum seluruh kegiatan sejak pendirian. Karena itu laporan ini tidak memuat angka pembanding.' FROM `Company` c WHERE c.`id` = 'pt-utama' AND @baru = 0;
INSERT IGNORE INTO `CatatanTeks` (`id`, `companyId`, `bulan`, `kunci`, `teks`)
SELECT 'tpl-umum.tambahan_modal', c.`id`, '*', 'umum.tambahan_modal', 'Pada masa awal operasional, direksi mendukung jalannya perusahaan dengan kontribusi berupa penyerahan aset usaha, hak pakai kantor, serta pembayaran sejumlah biaya operasional dan pembelian untuk kepentingan perusahaan. Kontribusi tersebut dicatat sebagai Tambahan Modal Disetor dalam ekuitas (Catatan 9).' FROM `Company` c WHERE c.`id` = 'pt-utama' AND @baru = 0;
INSERT IGNORE INTO `CatatanTeks` (`id`, `companyId`, `bulan`, `kunci`, `teks`)
SELECT 'tpl-umum.asal_kas', c.`id`, '*', 'umum.asal_kas', 'Saldo Kas dan Bank sebesar {saldo_kas} per {awal} terdiri dari kas perusahaan {kas_tunai} (modal disetor para pendiri, Akta Nomor 000), saldo rekening bank Bank Utama {saldo_bank} (sesuai mutasi bank per {sebelum_awal}), dan dana PT Contoh di rekening lain {dana_awal}. Saldo tersebut dilanjutkan sebagai saldo awal.' FROM `Company` c WHERE c.`id` = 'pt-utama' AND @baru = 0;
INSERT IGNORE INTO `PengaturanLaporan` (`id`, `namaPerusahaan`, `alamat`, `kontak`, `kota`, `direkturNama`, `direkturJabatan`, `penyusunNama`, `penyusunJabatan`, `updatedAt`)
SELECT c.`id`, 'PT Contoh Sejahtera', 'Jl. Contoh No.1, Kota Contoh 00000', 'www.contoh.co.id  |  admin@contoh.co.id  |  +620000000000', 'Kota Contoh', 'Nama Direktur', 'Direktur Utama', 'Nama Staf', 'HR & Finance', NOW(3)
FROM `Company` c WHERE c.`id` = 'pt-utama' AND @baru = 0;

ALTER TABLE `Company` DROP COLUMN `fiturPenuh`;

-- Tidak ada lini bawaan: setiap catatan wajib menyebut lininya (data lama tidak berubah)
ALTER TABLE `HutangManual` ALTER COLUMN `companyId` DROP DEFAULT;
ALTER TABLE `CatatanTeks` ALTER COLUMN `companyId` DROP DEFAULT;
ALTER TABLE `CatatanTambahan` ALTER COLUMN `companyId` DROP DEFAULT;
ALTER TABLE `ArsipLaporan` ALTER COLUMN `companyId` DROP DEFAULT;
ALTER TABLE `Proyek` ALTER COLUMN `companyId` DROP DEFAULT;
ALTER TABLE `Faktur` ALTER COLUMN `companyId` DROP DEFAULT;
ALTER TABLE `Aset` ALTER COLUMN `companyId` DROP DEFAULT;
ALTER TABLE `Koreksi` ALTER COLUMN `companyId` DROP DEFAULT;
ALTER TABLE `Jurnal` ALTER COLUMN `companyId` DROP DEFAULT;
UPDATE `Ketetapan` SET `keterangan` = 'Konsep dompet: 0 = lama, 1 = pengeluaran dari rekening bersama mengurangi kas lini utama. Jangan ubah tanpa membandingkan dulu.' WHERE `kunci` = 'konsep_dompet';

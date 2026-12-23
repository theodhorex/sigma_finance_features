-- Mesin company (A2-C): company per transaksi, jurnal Store/Robotics, alokasi biaya, saldo awal company.
-- Tidak mengubah satu pun jurnal PT Contoh. Semua kolom baru bernilai bawaan yang menjaga perilaku lama.

-- Akun baru untuk buku Store/Robotics (bagan akun bersama; PT Contoh tidak memakainya).
INSERT INTO `Akun` (`id`, `kode`, `nama`, `kelompok`, `normalBalance`, `aktif`) VALUES
  ('akun-1-1300', '1-1300', 'Kas dan Bank Rekening Lain', 'ASET', 'DEBIT', true),
  ('akun-1-1400', '1-1400', 'Persediaan', 'ASET', 'DEBIT', true),
  ('akun-3-3100', '3-3100', 'Modal dan Laba Ditahan Pemilik', 'EKUITAS', 'KREDIT', true),
  ('akun-3-3200', '3-3200', 'Prive (Pengambilan Pemilik)', 'EKUITAS', 'DEBIT', true),
  ('akun-4-2100', '4-2100', 'Pendapatan Penjualan Produk', 'PENDAPATAN', 'KREDIT', true),
  ('akun-4-2900', '4-2900', 'Retur dan Pengembalian Penjualan', 'PENDAPATAN', 'DEBIT', true),
  ('akun-5-2100', '5-2100', 'HPP Penjualan Produk', 'HPP', 'DEBIT', true),
  ('akun-6-2500', '6-2500', 'Beban Riset dan Pengembangan', 'BEBAN', 'DEBIT', true),
  ('akun-6-2600', '6-2600', 'Beban Pengiriman Penjualan', 'BEBAN', 'DEBIT', true);

-- Rekening: company yang boleh memakai rekening bersama (id dipisah koma). Kosong = ikut companyId (mode SATU).
ALTER TABLE `Rekening` ADD COLUMN `companyBoleh` VARCHAR(191) NOT NULL DEFAULT '';
-- Pemetaan sesuai jawaban Van (1 Des): selain Mandiri Bisnis PT Contoh, rekening milik Store dan Robotics; hanya BNI milik ketiganya.
-- Laci Toko dan Brangkas Store milik Store saja (pemetaan Tahap 55 yang disetujui).
UPDATE `Rekening` SET `mode` = 'SATU', `companyId` = 'pt-utama', `companyBoleh` = '' WHERE `nama` = 'Mandiri Bisnis PT Contoh';
UPDATE `Rekening` SET `mode` = 'SATU', `companyId` = 'store', `companyBoleh` = '' WHERE `nama` IN ('Laci Toko CONTOH Store', 'Brangkas Contoh Store (Offiline)');
UPDATE `Rekening` SET `mode` = 'BERSAMA', `companyId` = NULL, `companyBoleh` = 'pt-utama,store,robotics' WHERE `nama` = 'BNI';
UPDATE `Rekening` SET `mode` = 'BERSAMA', `companyId` = NULL, `companyBoleh` = 'store,robotics'
  WHERE `pemilik` = 'REKENING_LAIN' AND `nama` NOT IN ('BNI', 'Laci Toko CONTOH Store', 'Brangkas Contoh Store (Offiline)');

-- Kamus kategori: company bawaan dan akun yang dipakai buku Store/Robotics (null = ikut rekening / menunggu klasifikasi).
ALTER TABLE `KamusKategori` ADD COLUMN `companyId` VARCHAR(191) NULL, ADD COLUMN `akunCompanyKode` VARCHAR(191) NULL, ADD COLUMN `alokasi` BOOLEAN NOT NULL DEFAULT false;
UPDATE `KamusKategori` SET `companyId` = 'store' WHERE `arah` = 'KELUAR' AND `nama` IN
  ('Bahan Habis Pakai Store', 'Biaya Pengiriman Store', 'Part Contoh Store (Persediaan Barang Dagang)', 'Part Contoh Store - Pajak Administrasi', 'Perlengkapan Kantor Store', 'Biaya Listrik Gudang B');
UPDATE `KamusKategori` SET `companyId` = 'robotics' WHERE `arah` = 'KELUAR' AND `nama` IN
  ('Biaya Pengiriman Robotics', 'Bahan & Material Produksi', 'Alat & Mesin Produksi', 'Alat & Mesin Riset', 'Bahan & Material Riset');
UPDATE `KamusKategori` SET `akunCompanyKode` = '1-5000' WHERE `arah` = 'KELUAR' AND `kategoriAset` = true;
UPDATE `KamusKategori` SET `akunCompanyKode` = '1-1400' WHERE `arah` = 'KELUAR' AND `nama` IN ('Part Contoh Store (Persediaan Barang Dagang)', 'Bahan & Material Produksi');
UPDATE `KamusKategori` SET `akunCompanyKode` = '5-1100' WHERE `arah` = 'KELUAR' AND `nama` IN ('Alat & Mesin Project', 'Bahan & Material Project', 'Biaya Pengiriman Project');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-2500' WHERE `arah` = 'KELUAR' AND `nama` IN ('Alat & Mesin Riset', 'Bahan & Material Riset');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-2600' WHERE `arah` = 'KELUAR' AND `nama` IN ('Biaya Pengiriman', 'Biaya Pengiriman Store', 'Biaya Pengiriman Robotics');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-1500' WHERE `arah` = 'KELUAR' AND `nama` IN ('Alat & Mesin Produksi', 'Bahan Habis Pakai Store', 'Perlengkapan Kantor Store', 'Perlengkapan Alat Kantor (Habis Pakai)');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-2100' WHERE `arah` = 'KELUAR' AND `nama` IN ('Biaya Administrasi', 'Part Contoh Store - Pajak Administrasi');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-1600' WHERE `arah` = 'KELUAR' AND `nama` IN ('Biaya Listrik Gudang B', 'Biaya Listrik Gudang A', 'Biaya Internet', 'Biaya Subscription');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-1300' WHERE `arah` = 'KELUAR' AND `nama` IN ('Biaya Marketing & Iklan', 'Beban Kegiatan / Event');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-1200' WHERE `arah` = 'KELUAR' AND `nama` IN ('Employee Welfare Expense', 'Konsumsi Kantor');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-1100' WHERE `arah` = 'KELUAR' AND `nama` IN ('Biaya Gaji & Insentif', 'Biaya Jaminan Sosial Karyawan');
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-1800' WHERE `arah` = 'KELUAR' AND `nama` = 'Biaya pemeliharaan dan perbaikan kantor';
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-1700' WHERE `arah` = 'KELUAR' AND `nama` = 'Sewa Kantor / Bangunan';
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-1900' WHERE `arah` = 'KELUAR' AND `nama` = 'Transport & Akomodasi';
UPDATE `KamusKategori` SET `akunCompanyKode` = '6-2400' WHERE `arah` = 'KELUAR' AND `nama` IN ('Biaya Pajak Beacukai', 'Pajak PPN & PPh');
UPDATE `KamusKategori` SET `akunCompanyKode` = '4-2900' WHERE `arah` = 'KELUAR' AND `nama` = 'Pengembalian Dana';
UPDATE `KamusKategori` SET `akunCompanyKode` = '1-9900' WHERE `arah` = 'KELUAR' AND `nama` = 'Penyesuaian';
-- Alokasi biaya bersama (Tahap 56): awalnya gaji dan BPJS.
UPDATE `KamusKategori` SET `alokasi` = true WHERE `arah` = 'KELUAR' AND `nama` IN ('Biaya Gaji & Insentif', 'Biaya Jaminan Sosial Karyawan');

-- Transaksi: pilihan company manual ("store", "robotics", "belum" atau "ALOKASI" = dibagi menurut porsi pendapatan).
ALTER TABLE `Transaksi` ADD COLUMN `companyManual` VARCHAR(191) NULL;

-- Aset milik company (bawaan PT Contoh, jadi aset lama tidak berubah).
ALTER TABLE `Aset` ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama';

-- Saldo awal buku company selain PT Contoh (saldo normal akun: positif = sisi normal akun itu). Lawan otomatis ke 3-3100.
CREATE TABLE `SaldoAwalCompany` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `akunKode` VARCHAR(191) NOT NULL,
    `saldo` DECIMAL(18, 2) NOT NULL,
    `catatan` VARCHAR(191) NULL,

    UNIQUE INDEX `SaldoAwalCompany_companyId_akunKode_key`(`companyId`, `akunKode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `SaldoAwalCompany` ADD CONSTRAINT `SaldoAwalCompany_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `Company`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `SaldoAwalCompany` ADD CONSTRAINT `SaldoAwalCompany_akunKode_fkey` FOREIGN KEY (`akunKode`) REFERENCES `Akun`(`kode`) ON DELETE RESTRICT ON UPDATE CASCADE;

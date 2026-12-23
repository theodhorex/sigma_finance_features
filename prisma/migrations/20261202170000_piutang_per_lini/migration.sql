-- Tahap 69 Langkah 7: Piutang per lini + kolom Jenis. Tidak mengubah jurnal (hitungProyek tetap membaca atasNama).
ALTER TABLE `Proyek` ADD COLUMN `jenis` ENUM('PROYEK','PENJUALAN','PENGADAAN') NOT NULL DEFAULT 'PROYEK',
  ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama';
UPDATE `Proyek` SET `companyId` = 'belum' WHERE `atasNama` = 'PERORANGAN';

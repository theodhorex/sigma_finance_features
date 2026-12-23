-- Saldo awal company bisa dimulai di bulan selain Juni (hanya bila belum ada riwayat sebelumnya).
ALTER TABLE `SaldoAwalCompany` ADD COLUMN `bulan` VARCHAR(7) NOT NULL DEFAULT '2026-06';

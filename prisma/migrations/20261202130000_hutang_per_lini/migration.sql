-- Tahap 69 Langkah 4: hutang per lini. Catatan hutang manual yang ada otomatis milik PT Contoh, jurnal PT Contoh tidak berubah.
ALTER TABLE `HutangManual` ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama';
CREATE INDEX `HutangManual_companyId_idx` ON `HutangManual`(`companyId`);

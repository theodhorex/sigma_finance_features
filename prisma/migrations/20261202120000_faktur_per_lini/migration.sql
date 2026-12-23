-- Tahap 69 Langkah 3: faktur pajak per lini. Faktur yang ada otomatis milik PT Contoh (bawaan kolom), jadi jurnal PT Contoh tidak berubah.
ALTER TABLE `Faktur` ADD COLUMN `companyId` VARCHAR(191) NOT NULL DEFAULT 'pt-utama';
-- Indeks lama dipakai kunci asing proyekId? Tidak (proyekId punya indeks sendiri), aman dihapus.
DROP INDEX `Faktur_jenis_nomor_key` ON `Faktur`;
CREATE UNIQUE INDEX `Faktur_companyId_jenis_nomor_key` ON `Faktur`(`companyId`, `jenis`, `nomor`);

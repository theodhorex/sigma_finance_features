-- Tahap 69 Langkah 1 (Pengaturan Aset): metode penyusutan per aset + kategori aset tetap.
-- Semua aset yang ada otomatis GARIS_LURUS (bawaan kolom), jadi penyusutan PT Contoh tidak berubah.
ALTER TABLE `Aset` ADD COLUMN `metode` ENUM('GARIS_LURUS', 'SALDO_MENURUN', 'TANPA_SUSUT') NOT NULL DEFAULT 'GARIS_LURUS';
CREATE TABLE `KategoriAset` (
  `id` VARCHAR(191) NOT NULL,
  `nama` VARCHAR(191) NOT NULL,
  `umurBulan` INTEGER NOT NULL DEFAULT 60,
  `metode` ENUM('GARIS_LURUS', 'SALDO_MENURUN', 'TANPA_SUSUT') NOT NULL DEFAULT 'GARIS_LURUS',
  `aktif` BOOLEAN NOT NULL DEFAULT true,
  `urut` INTEGER NOT NULL DEFAULT 50,
  `catatan` TEXT NULL,
  UNIQUE INDEX `KategoriAset_nama_key`(`nama`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
INSERT INTO `KategoriAset` (`id`, `nama`, `umurBulan`, `metode`, `urut`, `catatan`) VALUES
  ('ka-peralatan-kantor', 'Peralatan Kantor dan Elektronik', 60, 'GARIS_LURUS', 10, 'Umur bawaan 5 tahun (sama dengan aturan lama).'),
  ('ka-mesin-peralatan', 'Mesin dan Peralatan', 96, 'GARIS_LURUS', 20, 'Mesin produksi, robot, alat berat ringan.'),
  ('ka-gedung-permanen', 'Gedung dan Bangunan Permanen', 240, 'GARIS_LURUS', 30, 'Tanah dicatat terpisah (tidak disusutkan).'),
  ('ka-gedung-tidak-permanen', 'Gedung dan Bangunan Tidak Permanen', 120, 'GARIS_LURUS', 40, NULL),
  ('ka-tanah', 'Tanah', 0, 'TANPA_SUSUT', 50, 'Tanah tidak disusutkan (PSAK 16).');

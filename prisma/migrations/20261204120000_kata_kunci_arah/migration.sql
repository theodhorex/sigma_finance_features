-- Kata kunci menjadi filter kedua sesudah kamus: perlu arah. Aturan lama hanya pernah dipakai untuk pengeluaran.
ALTER TABLE `AturanPengecualian` ADD COLUMN `arah` ENUM('MASUK', 'KELUAR', 'PINDAH') NOT NULL DEFAULT 'KELUAR';

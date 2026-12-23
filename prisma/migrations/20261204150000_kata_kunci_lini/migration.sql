-- Kata kunci bisa dibatasi pada lini bisnis tertentu (id company dipisah koma). Kosong = semua lini.
ALTER TABLE `AturanPengecualian` ADD COLUMN `lini` VARCHAR(191) NOT NULL DEFAULT '';
ALTER TABLE `KataKunciHutang` ADD COLUMN `lini` VARCHAR(191) NOT NULL DEFAULT '';

-- Porsi persen tetap per kategori (Tahap 65). Kolom kosong = perilaku lama (porsi pendapatan); tidak mengubah satu jurnal pun.
ALTER TABLE `KamusKategori` ADD COLUMN `porsiLini` VARCHAR(191) NULL;

-- Kolom Jenis tidak dipakai lagi oleh mesin: pemasukan "Toko"/"Lain" kini cukup ditandai tidak Dicatat.
UPDATE `KamusKategori` SET `dicatat` = 0 WHERE `arah` = 'MASUK' AND `jenis` IN ('Toko', 'Lain');

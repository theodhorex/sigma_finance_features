-- Tahap 65 logika baru: tiap lini punya kamus akunnya sendiri; kategori tanpa akun di suatu lini = tidak dicatat di lini itu.
-- Agar hasil lama identik, akun bersama (KamusKategori.akunCompanyKode) disalin dulu ke setiap lini non PT Contoh untuk kategori pengeluaran.
-- Kolom akunCompanyKode tetap ada hanya sebagai akun penampung "Belum Ditentukan".
INSERT IGNORE INTO `KamusAkunCompany` (`id`, `kamusId`, `companyId`, `akunKode`)
SELECT CONCAT('kac-', REPLACE(UUID(), '-', '')), k.`id`, c.`id`, k.`akunCompanyKode`
FROM `KamusKategori` k CROSS JOIN `Company` c
WHERE k.`arah` = 'KELUAR' AND k.`akunCompanyKode` IS NOT NULL AND c.`teknis` = false AND c.`id` <> 'pt-utama';

-- Tahap 69 Langkah 6: saklar konsep dompet. 0 = perilaku lama (Tambahan Modal 3-1200); 1 = dompet (kas PT Contoh 1-1200).
-- Bawaan 0 agar tidak ada jurnal yang berubah sebelum Van menyetujui perbandingan per bulan.
INSERT IGNORE INTO `Ketetapan` (`kunci`, `nilai`, `keterangan`) VALUES ('konsep_dompet', '0', 'Konsep dompet (Tahap 69): 0 = lama, 1 = pengeluaran dari dompet mengurangi kas PT Contoh. Jangan ubah tanpa membandingkan dulu.');

-- T2: pilihan manual hasil review (menimpa saran mesin) beserta alasan wajibnya.
ALTER TABLE `Transaksi`
    ADD COLUMN `keputusanManual` ENUM('INPUT', 'TIDAK_INPUT', 'REVIEW') NULL,
    ADD COLUMN `alasanManual` TEXT NULL;

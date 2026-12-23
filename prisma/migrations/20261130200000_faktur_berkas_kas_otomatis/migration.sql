-- AlterTable
ALTER TABLE `Faktur` ADD COLUMN `berkasNama` VARCHAR(191) NULL,
    ADD COLUMN `berkasPath` VARCHAR(191) NULL,
    ADD COLUMN `berkasTipe` VARCHAR(191) NULL,
    ADD COLUMN `berkasUkuran` INTEGER NULL;


-- Kolom "Kas" di tab Kas dan Bank kini otomatis (ketetapan kas_tunai), bukan isian manual: hapus kolom manual lama (tidak berisi saldo).
DELETE FROM `SaldoKasBank` WHERE `kasBankId` = 'kasbank_kas';
DELETE FROM `KasBank` WHERE `id` = 'kasbank_kas';

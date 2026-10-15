import {
  NeracaKategori,
  PosisiMutasi,
  JenisEfek,
  UploadType,
} from "@prisma/client";
import {
  CategorizationRuleFull,
  createFallbackRule,
  determinePosisiSekunder,
} from "./categorize";

/**
 * Representasi baris draft jurnal neraca sebelum disimpan ke tabel JurnalNeraca.
 */
export interface DraftJurnalNeraca {
  tanggal: Date;
  kategoriNeraca: NeracaKategori;
  kategoriTujuan: string;
  nominal: number;
  posisi: PosisiMutasi;
  jenisEfek: JenisEfek;
  deskripsi?: string | null;
  categorizationRuleId?: string | null;
}

/**
 * Pure function untuk menyusun draft entri jurnal neraca dari rule yang cocok + nominal + tanggal.
 *
 * Logika Arah Mutasi (Debet/Kredit) Standar Akuntansi Berpasangan (Double-Entry):
 * 1. Efek Utama (Akun Utama / Kas Berjalan):
 *    - PEMASUKAN: Posisi DEBIT. Pilar ASET (Kas Berjalan) bertambah di DEBIT (+).
 *    - PENGELUARAN: Posisi KREDIT. Likuiditas aset kas berkurang di KREDIT (-).
 *    - Rumus akumulasi Kas Berjalan: SUM(Debit) - SUM(Kredit).
 *
 * 2. Efek Sekunder (Akun Terdampak / Sisi Ganda):
 *    - Dieksekusi HANYA jika rule.logikaPerhitungan !== "TIDAK_BERPENGARUH".
 *    - Pilar ASET: Bertambah di DEBIT (MENAMBAH_KATEGORI_LAIN), berkurang di KREDIT (MENGURANGI_KATEGORI_LAIN).
 *    - Pilar LIABILITAS & EKUITAS: Bertambah di KREDIT (MENAMBAH_KATEGORI_LAIN), berkurang di DEBIT (MENGURANGI_KATEGORI_LAIN).
 *    - Menjamin jurnal selalu seimbang (Total Debit = Total Kredit) untuk setiap transaksi.
 *
 * 3. Fallback (Tidak Ada Rule yang Cocok):
 *    - Jika rule bernilai null atau undefined, fungsi secara otomatis menggunakan createFallbackRule()
 *      yang menempatkan efek utama pada ASET -> Kas Berjalan (tanpa efek sekunder).
 *
 * @deprecated Gunakan `buildBalancedJurnalEntries` dari `lib/categorize`.
 * Fungsi ini dipertahankan untuk backward compatibility dan telah diselaraskan
 * dengan konvensi akuntansi berpasangan yang baku.
 */
export function buildJurnalEntries(
  rule: CategorizationRuleFull | null | undefined,
  nominal: number | { toNumber?: () => number; toString?: () => string },
  tanggal: Date,
  uploadType?: UploadType,
  deskripsi?: string | null
): DraftJurnalNeraca[] {
  const effectiveType: UploadType = uploadType ?? rule?.type ?? "PENGELUARAN";
  const activeRule = rule ?? createFallbackRule(effectiveType);

  // Normalisasi nominal agar selalu bernilai positif murni (arah dicerminkan oleh DEBIT/KREDIT)
  const rawNominal = typeof nominal === "number" ? nominal : Number(nominal);
  const cleanNominal = Math.abs(rawNominal);
  const entryDate = tanggal instanceof Date ? tanggal : new Date(tanggal);

  const entries: DraftJurnalNeraca[] = [];

  // 1. Entri Efek Utama (Selalu ada minimal 1 entri)
  // PEMASUKAN menambah kas (DEBIT), PENGELUARAN mengurangi kas (KREDIT)
  const posisiUtama: PosisiMutasi = effectiveType === "PEMASUKAN" ? "DEBIT" : "KREDIT";

  entries.push({
    tanggal: entryDate,
    kategoriNeraca: activeRule.kategoriNeraca ?? "ASET",
    kategoriTujuan: activeRule.kategoriTujuan ?? "Kas Berjalan",
    nominal: cleanNominal,
    posisi: posisiUtama,
    jenisEfek: "UTAMA",
    deskripsi: deskripsi ?? null,
    categorizationRuleId: activeRule.id && activeRule.id !== "fallback" ? activeRule.id : null,
  });

  // 2. Entri Efek Sekunder (Hanya jika logikaPerhitungan !== TIDAK_BERPENGARUH dan akun terdampak valid)
  if (
    activeRule.logikaPerhitungan !== "TIDAK_BERPENGARUH" &&
    activeRule.kategoriNeracaTerdampak &&
    activeRule.kategoriTujuanTerdampak
  ) {
    const posisiSekunder: PosisiMutasi = determinePosisiSekunder(
      activeRule.kategoriNeracaTerdampak,
      activeRule.logikaPerhitungan
    );

    entries.push({
      tanggal: entryDate,
      kategoriNeraca: activeRule.kategoriNeracaTerdampak,
      kategoriTujuan: activeRule.kategoriTujuanTerdampak,
      nominal: cleanNominal,
      posisi: posisiSekunder,
      jenisEfek: "SEKUNDER",
      deskripsi: deskripsi ?? null,
      categorizationRuleId: activeRule.id && activeRule.id !== "fallback" ? activeRule.id : null,
    });
  }

  return entries;
}

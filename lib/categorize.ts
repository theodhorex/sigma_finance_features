import { prisma } from "@/lib/prisma";
import {
  UploadType,
  NeracaKategori,
  LogikaPerhitungan,
  PosisiMutasi,
  SumberJurnal,
  CategorizationRule,
} from "@prisma/client";
import type { DraftJurnalNeraca } from "./neraca";

export type DraftJurnalWithSumber = DraftJurnalNeraca & {
  sumber?: SumberJurnal;
};

export interface Rule {
  keyword: string;
  targetValue: string;
  priority: number;
}

/**
 * Interface rule lengkap 7 field bisnis neraca + field operasional (targetValue, priority)
 */
export interface CategorizationRuleFull {
  id?: string;
  keyword: string;                     // Field 1: Kata kunci pencocokan teks deskripsi
  type: UploadType;                    // Field 2: Tipe transaksi (PEMASUKAN, PENGELUARAN, dll.)
  kategoriNeraca: NeracaKategori;      // Field 3: Pilar neraca utama (ASET, LIABILITAS, EKUITAS)
  kategoriTujuan: string;              // Field 4: Sub-kategori akun utama (cth: "Kas Berjalan")
  logikaPerhitungan: LogikaPerhitungan;// Field 5: Logika efek samping
  kategoriNeracaTerdampak: NeracaKategori | null; // Field 6: Pilar neraca kedua jika field 5 != TIDAK_BERPENGARUH
  kategoriTujuanTerdampak: string | null;         // Field 7: Sub-kategori akun kedua
  targetValue: string;                 // Kategori/lini bisnis transaksi (backward compatibility)
  priority: number;                    // Bobot prioritas pencocokan (angka lebih tinggi lebih diprioritaskan)
  isActive?: boolean;
}

/**
 * Cari rule yang cocok dari deskripsi teks.
 * Matching case-insensitive. Jika ada >1 match, prioritas tertinggi + keyword terpanjang menang.
 */
export function applyRules(description: string, rules: Rule[]): string | null {
  if (!description || rules.length === 0) return null;
  const desc = description.toLowerCase();
  const matches = rules.filter((r) => desc.includes(r.keyword.toLowerCase()));
  if (matches.length === 0) return null;
  matches.sort(
    (a, b) =>
      b.priority - a.priority || b.keyword.length - a.keyword.length
  );
  return matches[0].targetValue;
}

/**
 * Default fallback rule jika tidak ada rule yang cocok.
 * Sesuai docs/RENCANA-FASE1-ATURAN-KATEGORISASI.md Bagian 3.2:
 * - Efek Utama: kategoriNeraca = ASET, kategoriTujuan = "Kas Berjalan"
 * - Field targetValue: "Lain-lain / Belum Terkategori"
 * - Efek Sekunder: logikaPerhitungan = TIDAK_BERPENGARUH
 */
export function createFallbackRule(type: UploadType = "PENGELUARAN"): CategorizationRuleFull {
  return {
    id: "fallback",
    keyword: "",
    type,
    kategoriNeraca: "ASET",
    kategoriTujuan: "Kas Berjalan",
    logikaPerhitungan: "TIDAK_BERPENGARUH",
    kategoriNeracaTerdampak: null,
    kategoriTujuanTerdampak: null,
    targetValue: "Lain-lain / Belum Terkategori",
    priority: -1,
    isActive: true,
  };
}

/**
 * Pencocokan rule lengkap (7 field) berbasis keyword deskripsi.
 * Signature tunggal yang bersih dan konsisten:
 * matchRuleFull(description, rules, type?)
 *
 * Menggunakan algoritma persis sama dengan applyRules():
 * - Case-insensitive substring match
 * - Sort order: priority DESC, keyword.length DESC
 *
 * Mengembalikan objek rule utuh jika cocok, atau null jika tidak ada keyword yang cocok.
 * Pilihan mengembalikan null (alih-alih langsung fallback object) bertujuan agar pemanggil
 * (seperti upload batch handler) dapat membedakan secara eksplisit antara transaksi yang
 * berhasil ter-match dengan aturan kustom vs transaksi yang memerlukan penanganan fallback default.
 * Jika membutuhkan fallback rule, gunakan createFallbackRule(type) atau biarkan helper neraca
 * menerapkannya secara otomatis.
 */
export function matchRuleFull<T extends CategorizationRuleFull = CategorizationRuleFull>(
  description: string,
  rules: T[],
  type?: UploadType
): T | null {
  if (!description || !rules || rules.length === 0) return null;
  const desc = description.toLowerCase();
  let candidateRules = rules;
  if (type) {
    candidateRules = candidateRules.filter((r) => r.type === type);
  }
  const matches = candidateRules.filter(
    (r) => r.keyword && desc.includes(r.keyword.toLowerCase())
  );
  if (matches.length === 0) return null;
  matches.sort(
    (a, b) =>
      b.priority - a.priority || b.keyword.length - a.keyword.length
  );
  return matches[0];
}

export const applyRulesFull = matchRuleFull;

/**
 * Ambil semua rules aktif dari DB, memuat semua kolom 7 field aturan neraca.
 * Signature tetap fetchActiveRules(type: UploadType) agar 100% backward-compatible.
 */
export async function fetchActiveRules(type: UploadType): Promise<CategorizationRule[]> {
  return prisma.categorizationRule.findMany({
    where: { type, isActive: true },
    orderBy: [{ priority: "desc" }, { keyword: "asc" }],
  });
}

/**
 * TABEL KEPUTUSAN PENENTUAN POSISI DEBIT / KREDIT JURNAL NERACA GANDA
 * ===================================================================
 * Konvensi Akuntansi Baku:
 * - ASET: Bertambah di DEBIT (+), berkurang di KREDIT (-)
 * - LIABILITAS: Bertambah di KREDIT (+), berkurang di DEBIT (-)
 * - EKUITAS: Bertambah di KREDIT (+), berkurang di DEBIT (-)
 *
 * Efek Utama selalu menyentuh akun Kas Berjalan (pilar ASET):
 * - PEMASUKAN (uang masuk kas)  -> Posisi UTAMA = DEBIT
 * - PENGELUARAN (uang keluar kas) -> Posisi UTAMA = KREDIT
 *
 * Efek Sekunder (Akun Terdampak) ditentukan agar JURNAL SELALU SEIMBANG (Total Debit = Total Kredit):
 * +-----+----------------+--------------+--------------------------+------------------+------------------+-----------------+---------------------------+
 * | No  | Tipe Transaksi | Posisi Utama | Kategori Terdampak       | Logika Bisnis    | Posisi Sekunder  | Total Jurnal    | Contoh Kasus              |
 * +-----+----------------+--------------+--------------------------+------------------+------------------+-----------------+---------------------------+
 * | 1   | PEMASUKAN      | DEBIT (Kas+) | LIABILITAS (Hutang)      | MENAMBAH (+)     | KREDIT (Hutang+) | Dr Kas / Cr Lia | Pinjaman Bank Rp150 jt    |
 * | 2   | PEMASUKAN      | DEBIT (Kas+) | EKUITAS (Modal)          | MENAMBAH (+)     | KREDIT (Modal+)  | Dr Kas / Cr Eku | Setor Modal Rp50 jt       |
 * | 3   | PEMASUKAN      | DEBIT (Kas+) | ASET (Aset Lain)         | MENGURANGI (-)   | KREDIT (Aset-)   | Dr Kas / Cr Ast | Jual Inventaris Rp20 jt   |
 * | 4   | PENGELUARAN    | KREDIT (Kas-)| ASET (Aset Tetap)        | MENAMBAH (+)     | DEBIT (Aset+)    | Dr Ast / Cr Kas | Beli Alat Rp15 jt         |
 * | 5   | PENGELUARAN    | KREDIT (Kas-)| LIABILITAS (Bayar Hutang)| MENGURANGI (-)   | DEBIT (Hutang-)  | Dr Lia / Cr Kas | Bayar Pokok Hutang Rp10 jt|
 * | 6   | PENGELUARAN    | KREDIT (Kas-)| EKUITAS (Prive/Dividen)  | MENGURANGI (-)   | DEBIT (Ekuitas-) | Dr Eku / Cr Kas | Tarik Prive Rp5 jt        |
 * | 7   | PEMASUKAN      | DEBIT (Kas+) | -                        | TIDAK_BERPENGARUH| -                | Efek Utama saja | Penjualan Produk Biasa    |
 * | 8   | PENGELUARAN    | KREDIT (Kas-)| -                        | TIDAK_BERPENGARUH| -                | Efek Utama saja | Biaya Iklan / Operasional |
 * +-----+----------------+--------------+--------------------------+------------------+------------------+-----------------+---------------------------+
 */
export function determinePosisiSekunder(
  kategoriNeracaTerdampak: NeracaKategori,
  logikaPerhitungan: LogikaPerhitungan,
  saldoNormalTerdampak?: PosisiMutasi
): PosisiMutasi {
  const effectiveSaldoNormal =
    saldoNormalTerdampak ??
    (kategoriNeracaTerdampak === "ASET" ? "DEBIT" : "KREDIT");

  if (effectiveSaldoNormal === "DEBIT") {
    // Akun bersaldo normal DEBIT bertambah di DEBIT, berkurang di KREDIT
    return logikaPerhitungan === "MENAMBAH_KATEGORI_LAIN" ? "DEBIT" : "KREDIT";
  } else {
    // Akun bersaldo normal KREDIT bertambah di KREDIT, berkurang di DEBIT
    return logikaPerhitungan === "MENAMBAH_KATEGORI_LAIN" ? "KREDIT" : "DEBIT";
  }
}

/**
 * Menghitung saldo murni menurut saldoNormal dari tabel KategoriTujuan:
 * - DEBIT: debit - kredit
 * - KREDIT: kredit - debit
 */
export function calculateSaldoByNormal(
  saldoNormal: PosisiMutasi,
  debit: number,
  kredit: number
): number {
  return saldoNormal === "DEBIT" ? debit - kredit : kredit - debit;
}

/**
 * Rumus saldo kategori pada laporan neraca memakai saldoNormal dari tabel KategoriTujuan (bukan hanya pilar):
 * - Hitung saldo menurut saldoNormal akun:
 *   - DEBIT = debit - kredit
 *   - KREDIT = kredit - debit
 * - Jika akun merupakan kontra-akun terhadap pilar neracanya (misal: Akumulasi Penyusutan Aset Tetap
 *   di pilar ASET dengan saldoNormal KREDIT), saldo ditampilkan negatif sebagai pengurang aset:
 *   -(kredit - debit).
 */
export function calculateSaldoKategori(
  kategoriNeraca: NeracaKategori,
  debit: number,
  kredit: number,
  saldoNormal?: PosisiMutasi
): number {
  const effectiveSaldoNormal: PosisiMutasi =
    saldoNormal ?? (kategoriNeraca === "ASET" ? "DEBIT" : "KREDIT");

  const saldoMenurutNormal = calculateSaldoByNormal(effectiveSaldoNormal, debit, kredit);
  const pilarNormal: PosisiMutasi = kategoriNeraca === "ASET" ? "DEBIT" : "KREDIT";

  if (effectiveSaldoNormal !== pilarNormal) {
    return -saldoMenurutNormal;
  }

  return saldoMenurutNormal;
}

export function mapUploadTypeToSumber(uploadType: UploadType): SumberJurnal {
  switch (uploadType) {
    case "PEMASUKAN":
      return "PEMASUKAN";
    case "PENGELUARAN":
      return "PENGELUARAN";
    case "PINDAH_AKUN":
      return "TRANSFER";
    case "ASET":
    case "LIABILITAS":
      return "SALDO_AWAL";
    default:
      return "ADJUSTMENT";
  }
}

/**
 * Pure function penyusun draft entri jurnal neraca seimbang (Double-Entry Bookkeeping).
 * Menjamin Total Debit = Total Kredit untuk seluruh transaksi dengan efek sekunder.
 */
export function buildBalancedJurnalEntries(
  rule: CategorizationRuleFull | null | undefined,
  nominal: number | { toNumber?: () => number; toString?: () => string },
  tanggal: Date,
  uploadType?: UploadType,
  deskripsi?: string | null,
  saldoNormalTerdampak?: PosisiMutasi
): DraftJurnalWithSumber[] {
  const effectiveType: UploadType = uploadType ?? rule?.type ?? "PENGELUARAN";
  const activeRule = rule ?? createFallbackRule(effectiveType);

  const rawNominal = typeof nominal === "number" ? nominal : Number(nominal);
  const cleanNominal = Math.abs(rawNominal);
  const entryDate = tanggal instanceof Date ? tanggal : new Date(tanggal);
  const sumber = mapUploadTypeToSumber(effectiveType);

  const entries: DraftJurnalWithSumber[] = [];

  // 1. Entri Efek Utama (Akun Kas Berjalan - pilar ASET)
  // PEMASUKAN menambah kas (DEBIT), PENGELUARAN mengurangi kas (KREDIT)
  const posisiUtama: PosisiMutasi = effectiveType === "PEMASUKAN" ? "DEBIT" : "KREDIT";

  entries.push({
    tanggal: entryDate,
    kategoriNeraca: activeRule.kategoriNeraca ?? "ASET",
    kategoriTujuan: activeRule.kategoriTujuan ?? "Kas Berjalan",
    nominal: cleanNominal,
    posisi: posisiUtama,
    jenisEfek: "UTAMA",
    sumber,
    deskripsi: deskripsi ?? null,
    categorizationRuleId: activeRule.id && activeRule.id !== "fallback" ? activeRule.id : null,
  });

  // 2. Entri Efek Sekunder (Akun Terdampak)
  if (
    activeRule.logikaPerhitungan !== "TIDAK_BERPENGARUH" &&
    activeRule.kategoriNeracaTerdampak &&
    activeRule.kategoriTujuanTerdampak
  ) {
    const posisiSekunder = determinePosisiSekunder(
      activeRule.kategoriNeracaTerdampak,
      activeRule.logikaPerhitungan,
      saldoNormalTerdampak
    );

    entries.push({
      tanggal: entryDate,
      kategoriNeraca: activeRule.kategoriNeracaTerdampak,
      kategoriTujuan: activeRule.kategoriTujuanTerdampak,
      nominal: cleanNominal,
      posisi: posisiSekunder,
      jenisEfek: "SEKUNDER",
      sumber,
      deskripsi: deskripsi ?? null,
      categorizationRuleId: activeRule.id && activeRule.id !== "fallback" ? activeRule.id : null,
    });
  }

  return entries;
}



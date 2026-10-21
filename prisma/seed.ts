// Seed KategoriTujuan (bagan akun neraca). Idempoten: upsert berdasarkan `nama`; ID tidak pernah diganti.
// Basis: tabel KategoriTujuan database lama (8 akun) + akun yang diperlukan agar neraca & impor berjalan.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { createPrismaClient } from "../lib/server/client";
import { deterministicId } from "../lib/server/ids";

type Seed = { nama: string; kategoriNeraca: "ASET" | "LIABILITAS" | "EKUITAS"; saldoNormal: "DEBIT" | "KREDIT"; urutan: number; isSistem: boolean };

export const KATEGORI_SEED: Seed[] = [
  // dari database lama (atribut sama)
  { nama: "Kas Berjalan", kategoriNeraca: "ASET", saldoNormal: "DEBIT", urutan: 1, isSistem: true },
  { nama: "Aset Tetap", kategoriNeraca: "ASET", saldoNormal: "DEBIT", urutan: 2, isSistem: true },
  { nama: "Akumulasi Penyusutan Aset Tetap", kategoriNeraca: "ASET", saldoNormal: "KREDIT", urutan: 3, isSistem: true },
  { nama: "Hutang Bank", kategoriNeraca: "LIABILITAS", saldoNormal: "KREDIT", urutan: 4, isSistem: false },
  { nama: "Hutang Perorangan", kategoriNeraca: "LIABILITAS", saldoNormal: "KREDIT", urutan: 5, isSistem: false },
  { nama: "Hutang Usaha", kategoriNeraca: "LIABILITAS", saldoNormal: "KREDIT", urutan: 6, isSistem: false },
  { nama: "Modal Pemilik", kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT", urutan: 7, isSistem: true },
  // baru: Laba Ditahan; "Laba (Rugi) Berjalan" lama diberi nama sesuai desain ("... diadjust")
  { nama: "Laba Ditahan", kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT", urutan: 8, isSistem: true },
  { nama: "Laba (Rugi) Berjalan diadjust", kategoriNeraca: "EKUITAS", saldoNormal: "KREDIT", urutan: 9, isSistem: true },
  // dipakai data liabilitas lama (kategori yang ada di tabel Liabilitas tetapi belum ada di KategoriTujuan)
  { nama: "Hutang Operasional", kategoriNeraca: "LIABILITAS", saldoNormal: "KREDIT", urutan: 10, isSistem: false },
  { nama: "Hutang Pajak", kategoriNeraca: "LIABILITAS", saldoNormal: "KREDIT", urutan: 11, isSistem: false },
];

export interface RuleBawaanSeed {
  keyword: string;
  type: "PEMASUKAN" | "PENGELUARAN";
  akunUtama: string;
  logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN";
  akunTerdampak: string;
  targetValue: string;
  priority: number;
}

export const ATURAN_BAWAAN_SEED: RuleBawaanSeed[] = [
  // PEMASUKAN
  {
    keyword: "Pinjaman Bank",
    type: "PEMASUKAN",
    akunUtama: "Kas Berjalan",
    logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
    akunTerdampak: "Hutang Bank",
    targetValue: "Pinjaman Bank",
    priority: 100,
  },
  {
    keyword: "Pinjaman Modal Kerja",
    type: "PEMASUKAN",
    akunUtama: "Kas Berjalan",
    logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
    akunTerdampak: "Hutang Bank",
    targetValue: "Pinjaman Bank",
    priority: 100,
  },
  // PENGELUARAN
  {
    keyword: "Pembelian Aset",
    type: "PENGELUARAN",
    akunUtama: "Kas Berjalan",
    logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
    akunTerdampak: "Aset Tetap",
    targetValue: "Pembelian Aset",
    priority: 100,
  },
  {
    keyword: "Beli Aset",
    type: "PENGELUARAN",
    akunUtama: "Kas Berjalan",
    logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
    akunTerdampak: "Aset Tetap",
    targetValue: "Pembelian Aset",
    priority: 100,
  },
  {
    keyword: "Pembelian Alat",
    type: "PENGELUARAN",
    akunUtama: "Kas Berjalan",
    logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN",
    akunTerdampak: "Aset Tetap",
    targetValue: "Pembelian Aset",
    priority: 100,
  },
];

export interface RuleSeedDbClient {
  categorizationRule: {
    findFirst(args: {
      where: { keyword: string; type: "PEMASUKAN" | "PENGELUARAN" };
      select?: { id: true };
    }): Promise<{ id: string } | null>;
    create(args: {
      data: {
        id: string;
        keyword: string;
        type: "PEMASUKAN" | "PENGELUARAN";
        targetValue: string;
        kategoriTujuanId: string;
        logikaPerhitungan: "MENAMBAH_KATEGORI_LAIN";
        kategoriTujuanTerdampakId: string;
        priority: number;
        isActive: boolean;
      };
    }): Promise<unknown>;
  };
  kategoriTujuan: {
    findUnique(args: {
      where: { nama: string };
      select?: { id: true };
    }): Promise<{ id: string } | null>;
  };
}

export async function seedRulesBawaan(db: RuleSeedDbClient): Promise<{ dibuat: number; dilewati: number }> {
  let dibuat = 0;
  let dilewati = 0;

  for (const r of ATURAN_BAWAAN_SEED) {
    const ada = await db.categorizationRule.findFirst({
      where: { keyword: r.keyword, type: r.type },
      select: { id: true },
    });

    if (ada) {
      dilewati++;
      continue;
    }

    const [katUtama, katTerdampak] = await Promise.all([
      db.kategoriTujuan.findUnique({ where: { nama: r.akunUtama }, select: { id: true } }),
      db.kategoriTujuan.findUnique({ where: { nama: r.akunTerdampak }, select: { id: true } }),
    ]);

    if (!katUtama) throw new Error(`Kategori tujuan "${r.akunUtama}" belum tersedia.`);
    if (!katTerdampak) throw new Error(`Kategori terdampak "${r.akunTerdampak}" belum tersedia.`);

    await db.categorizationRule.create({
      data: {
        id: deterministicId("rule", `${r.type}:${r.keyword}`),
        keyword: r.keyword,
        type: r.type,
        targetValue: r.targetValue,
        kategoriTujuanId: katUtama.id,
        logikaPerhitungan: r.logikaPerhitungan,
        kategoriTujuanTerdampakId: katTerdampak.id,
        priority: r.priority,
        isActive: true,
      },
    });
    dibuat++;
  }

  return { dibuat, dilewati };
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diset.");
  const db = createPrismaClient(url);
  try {
    let dibuat = 0;
    let diperbarui = 0;
    for (const k of KATEGORI_SEED) {
      const ada = await db.kategoriTujuan.findUnique({ where: { nama: k.nama }, select: { id: true } });
      await db.kategoriTujuan.upsert({
        where: { nama: k.nama },
        create: { id: randomUUID(), ...k, isActive: true },
        update: { kategoriNeraca: k.kategoriNeraca, saldoNormal: k.saldoNormal, urutan: k.urutan, isSistem: k.isSistem },
      });
      if (ada) diperbarui++;
      else dibuat++;
    }
    console.log(`Seed KategoriTujuan selesai: ${dibuat} dibuat, ${diperbarui} sudah ada (diselaraskan). Total ${KATEGORI_SEED.length}.`);

    const hasilRules = await seedRulesBawaan(db);
    console.log(`Seed Aturan Bawaan selesai: ${hasilRules.dibuat} dibuat, ${hasilRules.dilewati} sudah ada (dibiarkan). Total ${ATURAN_BAWAAN_SEED.length}.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

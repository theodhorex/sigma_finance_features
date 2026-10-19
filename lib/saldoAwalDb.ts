import type { NeracaKategori, Prisma } from "@prisma/client";
import {
  DraftSaldoAwal,
  SaldoExisting,
  KAT_AKUMULASI,
  KAT_ASET_TETAP,
  TAG_BAYAR_LIABILITAS,
  TAG_DEPRESIASI,
  TAG_SALDO_AWAL_ASET,
  TAG_SALDO_AWAL_KAS,
  TAG_SALDO_AWAL_LIABILITAS,
  buildSaldoAwalAset,
  buildSaldoAwalKas,
  buildSaldoAwalLiabilitas,
} from "./saldoAwal";

type Tx = Prisma.TransactionClient;

async function hapusJurnal(tx: Tx, prefixes: string[]) {
  await tx.jurnalNeraca.deleteMany({
    where: { OR: prefixes.map((p) => ({ deskripsi: { startsWith: p } })) },
  });
}

async function simpanJurnal(tx: Tx, drafts: DraftSaldoAwal[]) {
  if (drafts.length > 0) {
    await tx.jurnalNeraca.createMany({ data: drafts });
  }
}

/** Saldo bersih (debit - kredit) jurnal yang tersisa per akun s.d. cutoff. Panggil SETELAH hapusJurnal. */
async function saldoExisting(tx: Tx, cutoff: Date, pilar: NeracaKategori, nama?: string[]): Promise<SaldoExisting> {
  const agg = await tx.jurnalNeraca.groupBy({
    by: ["kategoriNeraca", "kategoriTujuan", "posisi"],
    _sum: { nominal: true },
    where: {
      tanggal: { lte: cutoff },
      kategoriNeraca: pilar,
      ...(nama ? { kategoriTujuan: { in: nama } } : {}),
    },
  });
  const map: SaldoExisting = new Map();
  for (const g of agg) {
    const key = `${g.kategoriNeraca}:${g.kategoriTujuan}`;
    const v = Number(g._sum.nominal ?? 0) * (g.posisi === "DEBIT" ? 1 : -1);
    map.set(key, (map.get(key) ?? 0) + v);
  }
  return map;
}

/**
 * Ganti jurnal pembukaan aset (dan penyusutan bulanan yang pernah diposting).
 * File acuan = patokan saldo di cutoff; jurnal hanya mencatat selisih terhadap jurnal transaksi yang ada.
 */
export async function terapkanSaldoAwalAset(tx: Tx, cutoff: Date) {
  await hapusJurnal(tx, [TAG_SALDO_AWAL_ASET, TAG_DEPRESIASI]);
  const rows = await tx.aset.findMany();
  const existing = await saldoExisting(tx, cutoff, "ASET", [KAT_ASET_TETAP, KAT_AKUMULASI]);
  const drafts = buildSaldoAwalAset(
    rows.map((a) => ({
      hargaBeli: Number(a.hargaBeli),
      nilaiResidu: a.nilaiResidu === null ? null : Number(a.nilaiResidu),
      umurEkonomisThn: a.umurEkonomisThn,
      tahunPembelian: a.tahunPembelian,
    })),
    cutoff,
    existing
  );
  await simpanJurnal(tx, drafts);
  return drafts.length;
}

/** Ganti jurnal pembukaan liabilitas (dan jurnal pembayaran sebelumnya), dengan rekonsiliasi yang sama. */
export async function terapkanSaldoAwalLiabilitas(tx: Tx, cutoff: Date) {
  await hapusJurnal(tx, [TAG_SALDO_AWAL_LIABILITAS, TAG_BAYAR_LIABILITAS]);
  const [rows, kategori] = await Promise.all([
    tx.liabilitas.findMany({ where: { sisa: { gt: 0 } } }),
    tx.kategoriTujuan.findMany({ where: { kategoriNeraca: "LIABILITAS" }, select: { nama: true } }),
  ]);
  const existing = await saldoExisting(tx, cutoff, "LIABILITAS");
  const drafts = buildSaldoAwalLiabilitas(
    rows.map((l) => ({ kategori: l.kategori, sisa: Number(l.sisa), mataUang: l.mataUang })),
    cutoff,
    existing,
    kategori.map((k) => k.nama)
  );
  await simpanJurnal(tx, drafts);
  return drafts.length;
}

export async function terapkanSaldoAwalKas(tx: Tx, nominal: number, cutoff: Date) {
  await hapusJurnal(tx, [TAG_SALDO_AWAL_KAS]);
  const drafts = buildSaldoAwalKas(nominal, cutoff);
  await simpanJurnal(tx, drafts);
  return drafts.length;
}

/** Cutoff dari input "YYYY-MM-DD"; default akhir hari ini. Mengembalikan null jika tidak valid. */
export function parseCutoff(raw: string | null | undefined): Date | null {
  if (!raw || !raw.trim()) {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999);
  return isNaN(d.getTime()) ? null : d;
}

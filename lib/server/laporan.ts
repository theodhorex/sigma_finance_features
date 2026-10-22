import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Entity, ReportLine } from "@/lib/types/dashboard";
import { monthBounds, yearBounds } from "./dates";
import { AKUN } from "./jurnal";
import { saldoTampil } from "./categorize";
import { getUsdIdrRate, toIdr } from "./kurs";
import type { Pilar, Posisi } from "./types";

const n = (v: unknown) => Number(v ?? 0);
const ENTITY_LABEL: Record<Exclude<Entity, "all">, string> = { robotics: "Robotics", store: "Store", project: "Project" };

// ─── Kondisi SQL bersama (dipakai ringkasan, laba rugi, chart) ─────────────────────────
/** Entity pada Pemasukan: kolom liniBisnis, mis. "[Robotics] Shopee ...". */
export function kondisiEntitasPemasukan(entity: Entity): Prisma.Sql {
  if (entity === "all") return Prisma.sql`1=1`;
  return Prisma.sql`p.liniBisnis LIKE ${`%[${ENTITY_LABEL[entity]}]%`}`;
}
/** Pengeluaran tidak punya liniBisnis: entity dipetakan lewat kategori (sama dengan aplikasi lama); "project" juga mencakup baris ber-project. */
export function kondisiEntitasPengeluaran(entity: Entity): Prisma.Sql {
  if (entity === "all") return Prisma.sql`1=1`;
  const like = Prisma.sql`x.kategori LIKE ${`%${ENTITY_LABEL[entity]}%`}`;
  return entity === "project" ? Prisma.sql`(${like} OR x.project IS NOT NULL)` : like;
}
/** Hanya transaksi OPERASIONAL: yang punya efek sekunder ke akun neraca (pinjaman, setor modal, beli aset, bayar hutang) dikecualikan. */
const operasionalPemasukan = Prisma.sql`NOT EXISTS (SELECT 1 FROM JurnalNeraca j JOIN KategoriTujuan kt ON kt.id = j.kategoriTujuanId WHERE j.pemasukanId = p.id AND j.jenisEfek = 'SEKUNDER' AND kt.nama <> ${AKUN.LABA_BERJALAN})`;
const operasionalPengeluaran = Prisma.sql`NOT EXISTS (SELECT 1 FROM JurnalNeraca j JOIN KategoriTujuan kt ON kt.id = j.kategoriTujuanId WHERE j.pengeluaranId = x.id AND j.jenisEfek = 'SEKUNDER' AND kt.nama <> ${AKUN.LABA_BERJALAN})`;

export interface Rentang { start: string; end: string } // [start, end)

export const kondisiPemasukan = (r: Rentang, entity: Entity) =>
  Prisma.sql`p.tanggal >= ${r.start} AND p.tanggal < ${r.end} AND ${kondisiEntitasPemasukan(entity)} AND ${operasionalPemasukan}`;
export const kondisiPengeluaran = (r: Rentang, entity: Entity) =>
  Prisma.sql`x.tanggal >= ${r.start} AND x.tanggal < ${r.end} AND ${kondisiEntitasPengeluaran(entity)} AND ${operasionalPengeluaran}`;

// ─── Laba rugi ──────────────────────────────────────────
interface Grup { label: string; mataUang: string; c: bigint | number; s: unknown }

export interface LabaRugi {
  revenue: ReportLine[]; totalRevenue: number; incomeCount: number;
  expense: ReportLine[]; totalExpense: number; expenseCount: number;
  net: number;
}

function gabung(rows: Grup[], rate: number): { lines: ReportLine[]; total: number; count: number } {
  const map = new Map<string, ReportLine>();
  for (const r of rows) {
    const label = r.label || "Lain-lain";
    const cur = map.get(label) ?? { label, count: 0, amount: 0 };
    cur.count = (cur.count ?? 0) + n(r.c);
    cur.amount += toIdr(n(r.s), r.mataUang, rate);
    map.set(label, cur);
  }
  const lines = [...map.values()].map((l) => ({ ...l, amount: Math.round(l.amount) })).sort((a, b) => b.amount - a.amount);
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0), count: lines.reduce((s, l) => s + (l.count ?? 0), 0) };
}

/** month 1-12 = satu bulan; null = satu tahun penuh (Januari sampai Desember). */
const rentangPeriode = (year: number, month: number | null): Rentang =>
  month === null ? yearBounds(year) : monthBounds(year, month);

export async function hitungLabaRugi(year: number, month: number | null, entity: Entity): Promise<LabaRugi> {
  const r = rentangPeriode(year, month);
  const [rate, pem, peng] = await Promise.all([
    getUsdIdrRate(),
    prisma.$queryRaw<Grup[]>(Prisma.sql`SELECT p.liniBisnis AS label, p.mataUang, COUNT(*) AS c, SUM(p.diterima) AS s FROM Pemasukan p WHERE ${kondisiPemasukan(r, entity)} GROUP BY p.liniBisnis, p.mataUang`),
    prisma.$queryRaw<Grup[]>(Prisma.sql`SELECT x.kategori AS label, x.mataUang, COUNT(*) AS c, SUM(x.nominal) AS s FROM Pengeluaran x WHERE ${kondisiPengeluaran(r, entity)} GROUP BY x.kategori, x.mataUang`),
  ]);
  const inc = gabung(pem, rate);
  const exp = gabung(peng, rate);
  return {
    revenue: inc.lines, totalRevenue: inc.total, incomeCount: inc.count,
    expense: exp.lines, totalExpense: exp.total, expenseCount: exp.count,
    net: inc.total - exp.total,
  };
}

// ─── Neraca ─────────────────────────────────────────────
export interface NeracaLaporan {
  assets: ReportLine[]; totalAssets: number;
  liabilities: ReportLine[]; totalLiabilities: number;
  equity: ReportLine[]; totalEquity: number;
  liabilitiesPlusEquity: number;
}

interface SaldoRow { nama: string; pilar: Pilar; saldoNormal: Posisi; isSistem: number | boolean; d: unknown; k: unknown; dPre: unknown; kPre: unknown }

/**
 * Neraca per akhir bulan (month = null: per akhir tahun, Laba Berjalan = laba setahun penuh), murni dari JurnalNeraca (saldo tiap KategoriTujuan menurut saldo normalnya).
 * Laba (Rugi) Berjalan dipecah di tampilan: yang tercatat sebelum awal bulan -> Laba Ditahan,
 * yang tercatat dalam bulan terpilih (s.d. akhir bulan) -> Laba (Rugi) Berjalan.
 * Neraca bersifat konsolidasi (tidak terpengaruh filter entity).
 */
export async function hitungNeraca(year: number, month: number | null): Promise<NeracaLaporan> {
  const r = rentangPeriode(year, month);
  const rows = await prisma.$queryRaw<SaldoRow[]>(Prisma.sql`
    SELECT kt.nama, kt.kategoriNeraca AS pilar, kt.saldoNormal, kt.isSistem,
      COALESCE(SUM(CASE WHEN j.tanggal < ${r.end} AND j.posisi = 'DEBIT' THEN j.nominal END), 0) AS d,
      COALESCE(SUM(CASE WHEN j.tanggal < ${r.end} AND j.posisi = 'KREDIT' THEN j.nominal END), 0) AS k,
      COALESCE(SUM(CASE WHEN j.tanggal < ${r.start} AND j.posisi = 'DEBIT' THEN j.nominal END), 0) AS dPre,
      COALESCE(SUM(CASE WHEN j.tanggal < ${r.start} AND j.posisi = 'KREDIT' THEN j.nominal END), 0) AS kPre
    FROM KategoriTujuan kt LEFT JOIN JurnalNeraca j ON j.kategoriTujuanId = kt.id
    WHERE kt.isActive = 1
    GROUP BY kt.id, kt.nama, kt.kategoriNeraca, kt.saldoNormal, kt.isSistem, kt.urutan
    ORDER BY kt.urutan`);

  const assets: ReportLine[] = [];
  const liabilities: ReportLine[] = [];
  const equity: ReportLine[] = [];
  let labaSebelum = 0;
  const bucket = { ASET: assets, LIABILITAS: liabilities, EKUITAS: equity } as const;

  for (const row of rows) {
    const d = n(row.d), k = n(row.k);
    let saldo = saldoTampil(row.pilar, row.saldoNormal, d, k);
    if (row.nama === AKUN.LABA_BERJALAN) {
      labaSebelum = saldoTampil(row.pilar, row.saldoNormal, n(row.dPre), n(row.kPre));
      saldo -= labaSebelum;
    }
    if (row.nama === AKUN.LABA_DITAHAN) continue; // digabung di bawah
    if (Math.round(saldo) === 0 && !row.isSistem) continue;
    bucket[row.pilar].push({ label: row.nama, amount: Math.round(saldo) });
  }
  const ditahanRow = rows.find((x) => x.nama === AKUN.LABA_DITAHAN);
  const ditahan = (ditahanRow ? saldoTampil(ditahanRow.pilar, ditahanRow.saldoNormal, n(ditahanRow.d), n(ditahanRow.k)) : 0) + labaSebelum;
  // urutan ekuitas: Modal Pemilik, Laba Ditahan, Laba (Rugi) Berjalan
  const idxBerjalan = equity.findIndex((l) => l.label === AKUN.LABA_BERJALAN);
  equity.splice(idxBerjalan < 0 ? equity.length : idxBerjalan, 0, { label: AKUN.LABA_DITAHAN, amount: Math.round(ditahan) });

  const sum = (ls: ReportLine[]) => ls.reduce((s, l) => s + l.amount, 0);
  const totalAssets = sum(assets), totalLiabilities = sum(liabilities), totalEquity = sum(equity);
  return { assets, totalAssets, liabilities, totalLiabilities, equity, totalEquity, liabilitiesPlusEquity: totalLiabilities + totalEquity };
}

// ─── Aset ───────────────────────────────────────────────
/** Nilai buku seluruh aset terdaftar = SUM(hargaBeli) - SUM(penyusutan s.d. akhir bulan terpilih). */
export async function hitungNilaiBukuAset(year: number, month: number): Promise<{ total: number; count: number }> {
  const [harga, susut] = await Promise.all([
    prisma.aset.aggregate({ _sum: { hargaBeli: true }, _count: { _all: true } }),
    prisma.penyusutanAset.aggregate({
      _sum: { nominal: true },
      where: { OR: [{ tahun: { lt: year } }, { tahun: year, bulan: { lte: month } }] },
    }),
  ]);
  return { total: Math.round(n(harga._sum.hargaBeli) - n(susut._sum.nominal)), count: harga._count._all };
}

export { yearBounds };

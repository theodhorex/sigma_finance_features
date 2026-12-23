// Laba Rugi berdampingan per lini: milik sendiri dipisah dari hasil alokasi (kolom JurnalBaris.alokasi).
// Jumlah semua kolom selalu sama dengan Laba Rugi gabungan karena dibaca dari baris jurnal yang sama.
import { prisma } from "@/lib/prisma";
import { muatLini, ID_BELUM } from "@/lib/company";

export const RINCI = {
  pendapatan: "Pendapatan milik sendiri", pendapatanAlokasi: "Pendapatan dari alokasi", hpp: "HPP",
  beban: "Beban milik sendiri", bebanAlokasi: "Beban dari alokasi", laba: "Laba (rugi) bersih",
} as const;
export type Rinci = keyof typeof RINCI;
export type Segmen = { kolom: { id: string; nama: string }[]; baris: { kunci: Rinci; label: string; nilai: number[]; total: number }[] };

const bulat = (n: number) => Math.round(n * 100) / 100;
const KELOMPOK_PL = ["PENDAPATAN", "PENDAPATAN_LAIN", "HPP", "BEBAN"] as const;

export async function barisSegmen(periode: string[], companyId?: string) {
  return prisma.jurnalBaris.findMany({
    where: { akun: { kelompok: { in: [...KELOMPOK_PL] } }, jurnal: { periode: { in: periode }, sumber: { notIn: ["TUTUP_BUKU", "SALDO_AWAL"] }, ...(companyId ? { companyId } : {}) } },
    select: {
      akunKode: true, debit: true, kredit: true, alokasi: true, akun: { select: { kelompok: true, nama: true } },
      jurnal: { select: { companyId: true, nomor: true, tanggal: true, uraian: true, alokasi: true, sumber: true, sumberId: true } },
    },
    orderBy: [{ jurnal: { tanggal: "asc" } }, { jurnal: { nomor: "asc" } }],
  });
}

/** Nilai satu baris menurut sisi normal laba rugi, dipecah menjadi bagian sendiri dan bagian dari alokasi. */
export function pecah(b: { debit: unknown; kredit: unknown; alokasi: unknown; akun: { kelompok: string } }) {
  const debit = Number(b.debit), kredit = Number(b.kredit), alok = Number(b.alokasi);
  const pendapatan = b.akun.kelompok === "PENDAPATAN" || b.akun.kelompok === "PENDAPATAN_LAIN";
  const nilai = pendapatan ? kredit - debit : debit - kredit;
  const dariAlokasi = alok ? (nilai < 0 ? -alok : alok) : 0;
  return { pendapatan, hpp: b.akun.kelompok === "HPP", nilai, dariAlokasi };
}

export async function labaRugiSegmen(periode: string[]): Promise<Segmen> {
  const [lini, rows] = await Promise.all([muatLini(prisma), barisSegmen(periode)]);
  const adaIsi = new Set(rows.map((r) => r.jurnal.companyId));
  const kolom = lini.filter((c) => (c.teknis ? adaIsi.has(c.id) : c.aktif || adaIsi.has(c.id))).map((c) => ({ id: c.id, nama: c.id === ID_BELUM ? "Menunggu Lini Bisnis" : c.nama }));
  const idx = new Map(kolom.map((k, i) => [k.id, i]));
  const kosong = () => kolom.map(() => 0);
  const v: Record<Rinci, number[]> = { pendapatan: kosong(), pendapatanAlokasi: kosong(), hpp: kosong(), beban: kosong(), bebanAlokasi: kosong(), laba: kosong() };
  for (const r of rows) {
    const i = idx.get(r.jurnal.companyId);
    if (i === undefined) continue;
    const x = pecah(r);
    if (x.hpp) v.hpp[i] += x.nilai;
    else if (x.pendapatan) { v.pendapatanAlokasi[i] += x.dariAlokasi; v.pendapatan[i] += x.nilai - x.dariAlokasi; }
    else { v.bebanAlokasi[i] += x.dariAlokasi; v.beban[i] += x.nilai - x.dariAlokasi; }
  }
  kolom.forEach((_, i) => { v.laba[i] = v.pendapatan[i] + v.pendapatanAlokasi[i] - v.hpp[i] - v.beban[i] - v.bebanAlokasi[i]; });
  return {
    kolom,
    baris: (Object.keys(RINCI) as Rinci[]).map((k) => ({ kunci: k, label: RINCI[k], nilai: v[k].map(bulat), total: bulat(v[k].reduce((a, b) => a + b, 0)) })),
  };
}

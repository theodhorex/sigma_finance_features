// Satu mekanisme untuk semua yang dipakai bersama (kategori, sewa, aset, jurnal manual).
// Aturan = lini penerima + dasar (persen tetap | porsi pendapatan) + bulan mulai berlaku. Lini TERAKHIR menerima sisa pembulatan,
// sehingga total sesudah dibagi selalu sama persis dengan sebelum dibagi.
import type { JurnalSpec, BarisSpec } from "@/lib/jurnal-tipe";
import type { PetaPeran } from "@/lib/peran";

export type Aturan = { id: string; nama: string; dasar: "PERSEN" | "PENDAPATAN"; mulai: string; aktif: boolean; lini: string[]; persen: Map<string, number> };

export const bulatkan = (n: number) => Math.round(n * 100) / 100;

type BarisAturan = { id: string; nama: string; dasar: string; mulai: string; aktif: boolean; porsi: { companyId: string; persen: unknown; urut: number }[] };
export function jadiAturan(a: BarisAturan): Aturan {
  const p = [...a.porsi].sort((x, y) => x.urut - y.urut);
  return { id: a.id, nama: a.nama, dasar: a.dasar === "PENDAPATAN" ? "PENDAPATAN" : "PERSEN", mulai: a.mulai, aktif: a.aktif, lini: p.map((x) => x.companyId), persen: new Map(p.map((x) => [x.companyId, Number(x.persen)])) };
}
export const berlaku = (a: Aturan | undefined | null, bulan: string): a is Aturan => !!a && a.aktif && a.lini.length > 0 && (!a.mulai || bulan >= a.mulai);

/** Bagi nominal ke beberapa lini menurut `persen`, atau menurut pendapatan; tanpa dasar sama sekali dibagi rata. */
export function bagiNominal(lini: string[], nominal: number, pendapatan: Map<string, number>, persen?: Map<string, number>): [string, number][] {
  const bobot = lini.map((id) => (persen ? persen.get(id) ?? 0 : pendapatan.get(id) ?? 0));
  const jumlah = bobot.reduce((a, b) => a + b, 0);
  let sisa = nominal;
  return lini.map((id, i) => {
    const bagian = i === lini.length - 1 ? sisa : bulatkan(nominal * (jumlah > 0 ? bobot[i] / jumlah : 1 / lini.length));
    sisa = bulatkan(sisa - bagian);
    return [id, bagian];
  });
}
export const bagiAturan = (a: Aturan, nominal: number, pendapatan: Map<string, number>) =>
  bagiNominal(a.lini, nominal, pendapatan, a.dasar === "PERSEN" ? a.persen : undefined);

export type SpecLini = JurnalSpec & { companyId: string };

/**
 * Membagi jurnal milik satu lini pemegang (kas/aset ada di bukunya) ke lini penerima menurut aturan.
 * Hanya baris laba rugi yang dibagi. Lini yang tidak memegang kas mencatat lawannya ke Modal Pemilik (keputusan Tahap 71 no. 4):
 *   pemegang : bagian lini lain dipindah dari akun laba rugi ke Modal Pemilik;
 *   penerima : akun laba rugi di sisi yang sama, lawannya Modal Pemilik di sisi sebaliknya.
 * Tiap lini tetap seimbang sendiri.
 */
export function bagikanSpec(spec: SpecLini, aturan: Aturan, pendapatan: Map<string, number>, labaRugi: (akun: string) => boolean, P: PetaPeran): SpecLini[] {
  const pemegang = spec.companyId;
  const milik: BarisSpec[] = [];
  const lain = new Map<string, BarisSpec[]>();
  let dibagi = false;
  for (const b of spec.baris) {
    if (!labaRugi(b.akunKode)) { milik.push(b); continue; }
    const diDebit = b.debit > 0;
    const sisi = (akun: string, n: number, debit: boolean, bagian = 0): BarisSpec => ({ akunKode: akun, debit: debit ? n : 0, kredit: debit ? 0 : n, ...(bagian ? { alokasi: bagian } : {}) });
    for (const [cid, n] of bagiAturan(aturan, diDebit ? b.debit : b.kredit, pendapatan)) {
      if (n === 0) continue;
      if (cid === pemegang) { milik.push(sisi(b.akunKode, n, diDebit, n)); continue; }
      dibagi = true;
      milik.push(sisi(P("MODAL_PEMILIK", pemegang), n, diDebit));
      const daftar = lain.get(cid) ?? [];
      daftar.push(sisi(b.akunKode, n, diDebit, n), sisi(P("MODAL_PEMILIK", cid), n, !diDebit));
      lain.set(cid, daftar);
    }
  }
  if (!dibagi) return [spec];
  const tanda = { alokasi: aturan.nama };
  return [
    { ...spec, ...tanda, baris: milik },
    ...[...lain].map(([cid, baris]) => ({ ...spec, ...tanda, companyId: cid, sumberId: spec.sumberId ? `${spec.sumberId}:${cid}` : null, uraian: `${spec.uraian} (alokasi ${cid})`.slice(0, 190), baris })),
  ];
}

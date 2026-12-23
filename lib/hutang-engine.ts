// Mesin hutang: catatan hutang manual per lini -> jurnal pada akun utang pinjaman.
// Pengenalan hutang dari kata kunci transaksi ada di lib/hutang.ts (cariHutang) dan dipakai pemilah tiap lini.
// PINJAMAN = Dr akun lawan / Cr utang pinjaman; PEMBAYARAN = Dr utang pinjaman / Cr akun lawan.
import type { Prisma, PrismaClient } from "@prisma/client";
import type { JurnalSpec } from "@/lib/jurnal-tipe";
import type { PetaPeran } from "@/lib/peran";
import { rentang } from "@/lib/periode";

type Tx = Prisma.TransactionClient | PrismaClient;
const bulatkan = (n: number) => Math.round(n * 100) / 100;

export async function jurnalHutangManual(tx: Tx, companyId: string, bulan: string, P: PetaPeran): Promise<JurnalSpec[]> {
  const { mulai, berikut } = rentang(bulan);
  const h = await tx.hutangManual.findMany({ where: { companyId, tanggal: { gte: mulai, lt: berikut } }, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] });
  return h.map((x, i) => {
    const n = bulatkan(Number(x.jumlah));
    const pinjam = x.jenis === "PINJAMAN";
    const utang = P("UTANG_PINJAMAN", companyId);
    return {
      tanggal: x.tanggal, uraian: `${pinjam ? "Pinjaman dari" : "Pembayaran hutang ke"} ${x.pihak}: ${x.uraian}`.slice(0, 190), sumber: "HUTANG" as const, sumberId: x.id, urutDalamSumber: i + 1,
      baris: pinjam ? [{ akunKode: x.akunLawanKode, debit: n, kredit: 0 }, { akunKode: utang, debit: 0, kredit: n }]
        : [{ akunKode: utang, debit: n, kredit: 0 }, { akunKode: x.akunLawanKode, debit: 0, kredit: n }],
    };
  });
}

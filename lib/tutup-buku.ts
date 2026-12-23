// Tutup buku tahunan per lini: saldo semua akun laba rugi per 31 Desember dipindahkan ke akun peran LABA_DITAHAN.
// Hanya bila seluruh bulan tahun itu sudah dikunci; selama tertutup, kuncinya tidak bisa dibuka.
import { prisma } from "@/lib/prisma";
import { muatLini, ID_BELUM } from "@/lib/company";
import { muatPeran } from "@/lib/peran";
import { BULAN_PENCATATAN, labelBulan, tanggalUtc } from "@/lib/periode";

const KELOMPOK_PL = ["PENDAPATAN", "PENDAPATAN_LAIN", "HPP", "BEBAN"] as const;
const bulat = (n: number) => Math.round(n * 100) / 100;

async function saldoPl(companyId: string, tahun: number, db: Pick<typeof prisma, "jurnalBaris"> = prisma) {
  const g = await db.jurnalBaris.groupBy({
    by: ["akunKode"],
    where: { akun: { kelompok: { in: [...KELOMPOK_PL] } }, jurnal: { companyId, tanggal: { lte: tanggalUtc(tahun, 12, 31)! } } },
    _sum: { debit: true, kredit: true },
  });
  return g.map((x) => ({ kode: x.akunKode, bersih: bulat(Number(x._sum.debit ?? 0) - Number(x._sum.kredit ?? 0)) })).filter((x) => x.bersih !== 0); // debit - kredit
}

export type StatusTutup = {
  companyId: string; nama: string; tahun: number; laba: number; ditutup: { oleh: string; pada: string } | null;
  halangan: string | null; // alasan belum bisa ditutup
  bisaBatal: boolean;
};

/** Tahun-tahun yang punya jurnal, per lini. */
export async function daftarTutupBuku(): Promise<{ status: StatusTutup[]; belumDitentukan: boolean }> {
  const [lini, jurnal, kunci, tutup] = await Promise.all([
    muatLini(prisma),
    prisma.jurnal.groupBy({ by: ["companyId", "periode"] }),
    prisma.periodeCompany.findMany({ where: { status: "TERKUNCI" } }),
    prisma.tutupBuku.findMany(),
  ]);
  const terkunci = new Set(kunci.map((k) => `${k.companyId}|${k.bulan}`));
  const status: StatusTutup[] = [];
  for (const c of lini.filter((x) => !x.teknis)) {
    const tahunAda = [...new Set(jurnal.filter((j) => j.companyId === c.id && BULAN_PENCATATAN.includes(j.periode)).map((j) => Number(j.periode.slice(0, 4))))].sort();
    for (const tahun of tahunAda) {
      const t = tutup.find((x) => x.companyId === c.id && x.tahun === tahun);
      const buka = BULAN_PENCATATAN.filter((b) => b.startsWith(`${tahun}-`) && !terkunci.has(`${c.id}|${b}`));
      const sebelum = tahunAda.find((y) => y < tahun && !tutup.some((x) => x.companyId === c.id && x.tahun === y));
      const laba = t ? Number(t.laba) : bulat(-(await saldoPl(c.id, tahun)).reduce((s, x) => s + x.bersih, 0));
      status.push({
        companyId: c.id, nama: c.nama, tahun, laba,
        ditutup: t ? { oleh: t.oleh, pada: t.dibuatPada.toISOString().slice(0, 10) } : null,
        halangan: t ? null : sebelum ? `Tutup buku tahun ${sebelum} dulu.` : buka.length ? `Belum dikunci: ${buka.map(labelBulan).join(", ")}.` : null,
        bisaBatal: !!t && !tutup.some((x) => x.companyId === c.id && x.tahun > tahun),
      });
    }
  }
  return { status, belumDitentukan: jurnal.some((j) => j.companyId === ID_BELUM) };
}

export type Hasil = { ok: true } | { ok: false; error: string; status: number };
const tolak = (error: string, status = 409): Hasil => ({ ok: false, error, status });

export async function tutupBuku(companyId: string, tahun: number, oleh: string): Promise<Hasil> {
  const s = (await daftarTutupBuku()).status.find((x) => x.companyId === companyId && x.tahun === tahun);
  if (!s) return tolak("Tidak ada jurnal untuk lini dan tahun itu.", 404);
  if (s.ditutup) return tolak("Tahun itu sudah ditutup.");
  if (s.halangan) return tolak(s.halangan);
  await prisma.$transaction(async (tx) => {
    const P = await muatPeran(tx);
    const ditahan = P("LABA_DITAHAN", companyId);
    const saldo = await saldoPl(companyId, tahun, tx);
    const laba = bulat(-saldo.reduce((t, x) => t + x.bersih, 0));
    const c = (await muatLini(tx)).find((x) => x.id === companyId)!;
    await tx.tutupBuku.create({ data: { companyId, tahun, laba, oleh } });
    if (!saldo.length) return;
    const baris = saldo.map((x) => ({ akunKode: x.kode, debit: x.bersih < 0 ? -x.bersih : 0, kredit: x.bersih > 0 ? x.bersih : 0 }));
    if (laba !== 0) baris.push({ akunKode: ditahan, debit: laba < 0 ? -laba : 0, kredit: laba > 0 ? laba : 0 });
    await tx.jurnal.create({
      data: {
        companyId, periode: `${tahun}-12`, nomor: `TUTUP-${c.kode}`.slice(0, 180), tanggal: tanggalUtc(tahun, 12, 31)!,
        uraian: `Tutup buku ${tahun}: laba (rugi) ${c.nama} dipindahkan ke saldo laba ditahan`, sumber: "TUTUP_BUKU", sumberId: `${companyId}|${tahun}`, dibekukan: true,
        baris: { create: baris.map((b, i) => ({ urut: i + 1, ...b })) },
      },
    });
  });
  return { ok: true };
}

export async function batalTutupBuku(companyId: string, tahun: number): Promise<Hasil> {
  if (!(await prisma.tutupBuku.findUnique({ where: { companyId_tahun: { companyId, tahun } } }))) return tolak("Tahun itu belum ditutup.", 404);
  if (await prisma.tutupBuku.findFirst({ where: { companyId, tahun: { gt: tahun } } })) return tolak("Batalkan dulu tutup buku tahun sesudahnya.");
  await prisma.$transaction([
    prisma.jurnal.deleteMany({ where: { sumber: "TUTUP_BUKU", sumberId: `${companyId}|${tahun}` } }),
    prisma.tutupBuku.delete({ where: { companyId_tahun: { companyId, tahun } } }),
  ]);
  return { ok: true };
}

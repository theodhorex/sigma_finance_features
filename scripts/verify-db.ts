// Verifikasi integritas: jumlah baris vs database lama, keseimbangan jurnal, persamaan akuntansi.
//   pnpm db:verify        (hanya SELECT)
import "dotenv/config";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { createPrismaClient } from "../lib/server/client";

const LEGACY_ENV = process.env.LEGACY_ENV_PATH ?? "/home/theo/Documents/magang/project/sigma_finance/.env";
const TABEL = ["UploadBatch", "Pemasukan", "Pengeluaran", "Aset", "PindahAkun", "Liabilitas", "CategorizationRule", "KategoriTujuan", "AsetHistory", "JurnalNeraca"];

async function main() {
  const baru = createPrismaClient(process.env.DATABASE_URL!);
  const lama = createPrismaClient(parse(readFileSync(LEGACY_ENV)).DATABASE_URL!);
  let ok = true;
  try {
    console.log("== (a) Jumlah baris: lama vs baru ==");
    for (const t of TABEL) {
      const [a] = await lama.$queryRawUnsafe<{ c: bigint }[]>(`SELECT COUNT(*) c FROM \`${t}\``);
      const [b] = await baru.$queryRawUnsafe<{ c: bigint }[]>(`SELECT COUNT(*) c FROM \`${t}\``);
      console.log(`${t.padEnd(20)} lama=${String(a.c).padStart(5)} baru=${String(b.c).padStart(5)}`);
    }
    const [ps] = await baru.$queryRawUnsafe<{ c: bigint }[]>("SELECT COUNT(*) c FROM PenyusutanAset");
    console.log(`PenyusutanAset (tabel baru)  baru=${ps.c}`);

    console.log("\n== (b) Keseimbangan jurnal ==");
    const [g] = await baru.$queryRawUnsafe<{ grup: bigint; baris: bigint; d: string; k: string }[]>(
      "SELECT COUNT(DISTINCT grupId) grup, COUNT(*) baris, SUM(CASE WHEN posisi='DEBIT' THEN nominal ELSE 0 END) d, SUM(CASE WHEN posisi='KREDIT' THEN nominal ELSE 0 END) k FROM JurnalNeraca");
    console.log(`grup=${g.grup} baris=${g.baris} SUM(DEBIT)=${g.d} SUM(KREDIT)=${g.k}`);
    const tak = await baru.$queryRawUnsafe<{ grupId: string; d: string; k: string }[]>(
      "SELECT grupId, SUM(CASE WHEN posisi='DEBIT' THEN nominal ELSE 0 END) d, SUM(CASE WHEN posisi='KREDIT' THEN nominal ELSE 0 END) k FROM JurnalNeraca GROUP BY grupId HAVING ABS(SUM(CASE WHEN posisi='DEBIT' THEN nominal ELSE -nominal END)) >= 0.005");
    console.log(`grup TIDAK seimbang: ${tak.length}`);
    if (tak.length) { ok = false; console.log(tak.slice(0, 10)); }
    const [fk] = await baru.$queryRawUnsafe<{ c: bigint }[]>(
      "SELECT COUNT(*) c FROM JurnalNeraca WHERE (pemasukanId IS NOT NULL)+(pengeluaranId IS NOT NULL)+(pindahAkunId IS NOT NULL)+(liabilitasId IS NOT NULL)+(asetId IS NOT NULL)+(penyusutanId IS NOT NULL) <> 1");
    console.log(`baris jurnal dengan jumlah FK sumber != 1: ${fk.c}`);
    if (Number(fk.c) !== 0) ok = false;

    console.log("\n== Persamaan akuntansi (semua jurnal) ==");
    const rows = await baru.$queryRawUnsafe<{ nama: string; pilar: string; saldoNormal: string; d: string; k: string }[]>(
      "SELECT kt.nama, kt.kategoriNeraca pilar, kt.saldoNormal, COALESCE(SUM(CASE WHEN j.posisi='DEBIT' THEN j.nominal END),0) d, COALESCE(SUM(CASE WHEN j.posisi='KREDIT' THEN j.nominal END),0) k FROM KategoriTujuan kt LEFT JOIN JurnalNeraca j ON j.kategoriTujuanId=kt.id GROUP BY kt.id ORDER BY kt.urutan");
    const tot = { ASET: 0, LIABILITAS: 0, EKUITAS: 0 } as Record<string, number>;
    for (const r of rows) {
      const d = Number(r.d), k = Number(r.k);
      const normal = r.saldoNormal === "DEBIT" ? d - k : k - d;
      const tampil = (r.pilar === "ASET") === (r.saldoNormal === "DEBIT") ? normal : -normal;
      tot[r.pilar] += tampil;
      console.log(`${r.pilar.padEnd(10)} ${r.nama.padEnd(34)} ${tampil.toFixed(2).padStart(18)}`);
    }
    const selisih = tot.ASET - tot.LIABILITAS - tot.EKUITAS;
    console.log(`Aset=${tot.ASET.toFixed(2)} Liabilitas=${tot.LIABILITAS.toFixed(2)} Ekuitas=${tot.EKUITAS.toFixed(2)} Selisih(A-L-E)=${selisih.toFixed(2)}`);
    if (Math.abs(selisih) >= 0.01) ok = false;
  } finally {
    await lama.$disconnect();
    await baru.$disconnect();
  }
  console.log(ok ? "\nHASIL: OK" : "\nHASIL: ADA MASALAH");
  process.exit(ok ? 0 : 1);
}
main();

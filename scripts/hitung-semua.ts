// Menghitung ulang semua bulan yang punya transaksi (dipakai uji banding). MENULIS: hanya untuk database acuan/uji.
import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { bangunUlang } from "@/lib/mesin";

async function main() {
  if (!/_(acuan|uji)$/.test(process.env.DATABASE_NAME ?? "")) throw new Error("Hanya untuk database berakhiran _acuan atau _uji.");
  await prisma.periode.updateMany({ data: { status: "TERBUKA" } });
  await prisma.periodeCompany.updateMany({ data: { status: "TERBUKA" } });
  await prisma.jurnal.updateMany({ where: { sumber: { not: "SALDO_AWAL" } }, data: { dibekukan: false } });
  const bulan = [...new Set((await prisma.transaksi.findMany({ select: { tanggal: true } })).map((t) => t.tanggal.toISOString().slice(0, 7)))].sort();
  for (const b of bulan) {
    const r = await bangunUlang(b);
    console.log(b, JSON.stringify(r.perLini));
  }
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });

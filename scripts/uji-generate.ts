// Membuat semua jenis dan format laporan untuk satu bulan lalu menghapusnya lagi. Hanya untuk database _uji.
//   DATABASE_NAME=..._uji tsx scripts/uji-generate.ts 2026-10
import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { buatLaporan, hapusArsip, bacaArsip, FORMAT, JENIS, type JenisLaporan } from "@/lib/generate";
import { daftarCompany } from "@/lib/company";

async function main() {
  if (!process.env.DATABASE_NAME?.endsWith("_uji")) throw new Error("Hanya untuk database _uji.");
  const bulan = process.argv[2] ?? "2026-10";
  const simpan = process.argv[3]; // folder untuk menyalin hasil
  const lini = ["all", ...(await daftarCompany()).map((c) => c.id)];
  let gagal = 0;
  for (const j of Object.keys(JENIS) as JenisLaporan[]) {
    for (const company of j === "LABA_RUGI_LINI" ? ["all"] : lini) {
      for (const f of FORMAT) {
        const h = await buatLaporan(j, f, j === "TAHUNAN" ? bulan.slice(0, 4) : bulan, company);
        if (!h.ok) { if (h.status !== 409) gagal++; console.log(`${j} ${company} ${f}: ${h.error}`); continue; }
        const b = await bacaArsip(h.id);
        if (simpan && b) (await import("node:fs")).writeFileSync(`${simpan}/${h.nama}`, b.isi);
        await hapusArsip(h.id);
      }
    }
    console.log(`selesai ${j}`);
  }
  console.log(gagal ? `GAGAL: ${gagal}` : "LULUS");
  process.exitCode = gagal ? 1 : 0;
}
main().finally(() => prisma.$disconnect());

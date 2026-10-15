import { PrismaClient, NeracaKategori } from "@prisma/client";

const prisma = new PrismaClient();

const KATEGORI_ITEMS: Array<{ nama: string; kategoriNeraca: NeracaKategori }> = [
  // Aset
  { nama: "Kas Berjalan", kategoriNeraca: NeracaKategori.ASET },
  { nama: "Aset Tetap", kategoriNeraca: NeracaKategori.ASET },
  // Liabilitas
  { nama: "Hutang Bank", kategoriNeraca: NeracaKategori.LIABILITAS },
  { nama: "Hutang Perorangan", kategoriNeraca: NeracaKategori.LIABILITAS },
  // Ekuitas
  { nama: "Modal Pemilik", kategoriNeraca: NeracaKategori.EKUITAS },
  { nama: "Laba Berjalan", kategoriNeraca: NeracaKategori.EKUITAS },
];

async function main() {
  console.log("🌱 Seeding KategoriTujuan...");

  let upsertedCount = 0;
  for (const item of KATEGORI_ITEMS) {
    await prisma.kategoriTujuan.upsert({
      where: { nama: item.nama },
      update: {
        kategoriNeraca: item.kategoriNeraca,
        isActive: true,
      },
      create: {
        nama: item.nama,
        kategoriNeraca: item.kategoriNeraca,
        isActive: true,
      },
    });
    upsertedCount++;
  }

  console.log(`✅ ${upsertedCount} KategoriTujuan berhasil di-upsert.`);
}

main()
  .catch((e) => {
    console.error("❌ Error seeding KategoriTujuan:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

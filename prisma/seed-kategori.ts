import { PrismaClient, NeracaKategori, PosisiMutasi } from "@prisma/client";

const prisma = new PrismaClient();

const KATEGORI_ITEMS: Array<{
  nama: string;
  kategoriNeraca: NeracaKategori;
  saldoNormal: PosisiMutasi;
  urutan: number;
  isSistem: boolean;
}> = [
  // Aset
  {
    nama: "Kas Berjalan",
    kategoriNeraca: NeracaKategori.ASET,
    saldoNormal: PosisiMutasi.DEBIT,
    urutan: 1,
    isSistem: true,
  },
  {
    nama: "Aset Tetap",
    kategoriNeraca: NeracaKategori.ASET,
    saldoNormal: PosisiMutasi.DEBIT,
    urutan: 2,
    isSistem: true,
  },
  {
    nama: "Akumulasi Penyusutan Aset Tetap",
    kategoriNeraca: NeracaKategori.ASET,
    saldoNormal: PosisiMutasi.KREDIT,
    urutan: 3,
    isSistem: true,
  },
  // Liabilitas
  {
    nama: "Hutang Bank",
    kategoriNeraca: NeracaKategori.LIABILITAS,
    saldoNormal: PosisiMutasi.KREDIT,
    urutan: 4,
    isSistem: false,
  },
  {
    nama: "Hutang Perorangan",
    kategoriNeraca: NeracaKategori.LIABILITAS,
    saldoNormal: PosisiMutasi.KREDIT,
    urutan: 5,
    isSistem: false,
  },
  {
    nama: "Hutang Usaha",
    kategoriNeraca: NeracaKategori.LIABILITAS,
    saldoNormal: PosisiMutasi.KREDIT,
    urutan: 6,
    isSistem: false,
  },
  // Ekuitas
  {
    nama: "Modal Pemilik",
    kategoriNeraca: NeracaKategori.EKUITAS,
    saldoNormal: PosisiMutasi.KREDIT,
    urutan: 7,
    isSistem: true,
  },
  {
    nama: "Laba (Rugi) Berjalan",
    kategoriNeraca: NeracaKategori.EKUITAS,
    saldoNormal: PosisiMutasi.KREDIT,
    urutan: 8,
    isSistem: true,
  },
];

async function main() {
  console.log("🌱 Seeding KategoriTujuan...");

  let upsertedCount = 0;
  for (const item of KATEGORI_ITEMS) {
    await prisma.kategoriTujuan.upsert({
      where: { nama: item.nama },
      update: {
        kategoriNeraca: item.kategoriNeraca,
        saldoNormal: item.saldoNormal,
        urutan: item.urutan,
        isSistem: item.isSistem,
        isActive: true,
      },
      create: {
        nama: item.nama,
        kategoriNeraca: item.kategoriNeraca,
        saldoNormal: item.saldoNormal,
        urutan: item.urutan,
        isSistem: item.isSistem,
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

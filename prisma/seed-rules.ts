/**
 * Seed default categorization rules berdasarkan pola data kantor.
 * Jalankan: npx ts-node prisma/seed-rules.ts
 * atau: node -r ts-node/register prisma/seed-rules.ts
 */
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const RULES: Array<{
  keyword: string;
  type: "PEMASUKAN" | "PENGELUARAN" | "ASET";
  targetValue: string;
  priority: number;
}> = [
  // ── PENGELUARAN ──────────────────────────────────────
  { keyword: "Grab", type: "PENGELUARAN", targetValue: "Transport & Akomodasi", priority: 5 },
  { keyword: "Gojek", type: "PENGELUARAN", targetValue: "Transport & Akomodasi", priority: 5 },
  { keyword: "Ojek", type: "PENGELUARAN", targetValue: "Transport & Akomodasi", priority: 5 },
  { keyword: "Bensin", type: "PENGELUARAN", targetValue: "Transport & Akomodasi", priority: 5 },
  { keyword: "Bandara", type: "PENGELUARAN", targetValue: "Transport & Akomodasi", priority: 4 },
  { keyword: "Hotel", type: "PENGELUARAN", targetValue: "Transport & Akomodasi", priority: 4 },
  { keyword: "Ongkir", type: "PENGELUARAN", targetValue: "Biaya Pengiriman", priority: 6 },
  { keyword: "Pengiriman", type: "PENGELUARAN", targetValue: "Biaya Pengiriman", priority: 5 },
  { keyword: "SiCepat", type: "PENGELUARAN", targetValue: "Biaya Pengiriman", priority: 6 },
  { keyword: "JNE", type: "PENGELUARAN", targetValue: "Biaya Pengiriman", priority: 6 },
  { keyword: "JNT", type: "PENGELUARAN", targetValue: "Biaya Pengiriman", priority: 6 },
  { keyword: "Anteraja", type: "PENGELUARAN", targetValue: "Biaya Pengiriman", priority: 6 },
  { keyword: "PCB", type: "PENGELUARAN", targetValue: "Bahan & Material Produksi", priority: 7 },
  { keyword: "Komponen", type: "PENGELUARAN", targetValue: "Bahan & Material Produksi", priority: 5 },
  { keyword: "Bahan", type: "PENGELUARAN", targetValue: "Bahan & Material Produksi", priority: 3 },
  { keyword: "Kamera", type: "PENGELUARAN", targetValue: "Bahan & Material Project", priority: 6 },
  { keyword: "Sensor", type: "PENGELUARAN", targetValue: "Bahan & Material Project", priority: 6 },
  { keyword: "Arduino", type: "PENGELUARAN", targetValue: "Bahan & Material Project", priority: 6 },
  { keyword: "Raspberry", type: "PENGELUARAN", targetValue: "Bahan & Material Project", priority: 6 },
  { keyword: "Kardus", type: "PENGELUARAN", targetValue: "Bahan Habis Pakai Store", priority: 6 },
  { keyword: "Packing", type: "PENGELUARAN", targetValue: "Bahan Habis Pakai Store", priority: 5 },
  { keyword: "Bubble Wrap", type: "PENGELUARAN", targetValue: "Bahan Habis Pakai Store", priority: 6 },
  { keyword: "PLN", type: "PENGELUARAN", targetValue: "Beban Listrik & Air", priority: 8 },
  { keyword: "Listrik", type: "PENGELUARAN", targetValue: "Beban Listrik & Air", priority: 7 },
  { keyword: "Air", type: "PENGELUARAN", targetValue: "Beban Listrik & Air", priority: 4 },
  { keyword: "Internet", type: "PENGELUARAN", targetValue: "Beban Internet & Telepon", priority: 7 },
  { keyword: "Wifi", type: "PENGELUARAN", targetValue: "Beban Internet & Telepon", priority: 7 },
  { keyword: "Telkom", type: "PENGELUARAN", targetValue: "Beban Internet & Telepon", priority: 7 },
  { keyword: "Pulsa", type: "PENGELUARAN", targetValue: "Beban Internet & Telepon", priority: 6 },
  { keyword: "Gaji", type: "PENGELUARAN", targetValue: "Beban Gaji & Upah", priority: 9 },
  { keyword: "Honor", type: "PENGELUARAN", targetValue: "Beban Gaji & Upah", priority: 8 },
  { keyword: "Upah", type: "PENGELUARAN", targetValue: "Beban Gaji & Upah", priority: 8 },
  { keyword: "THR", type: "PENGELUARAN", targetValue: "Beban Gaji & Upah", priority: 8 },
  { keyword: "Makan", type: "PENGELUARAN", targetValue: "Beban Konsumsi", priority: 6 },
  { keyword: "Minum", type: "PENGELUARAN", targetValue: "Beban Konsumsi", priority: 6 },
  { keyword: "Snack", type: "PENGELUARAN", targetValue: "Beban Konsumsi", priority: 6 },
  { keyword: "Konsumsi", type: "PENGELUARAN", targetValue: "Beban Konsumsi", priority: 7 },
  { keyword: "Sewa", type: "PENGELUARAN", targetValue: "Beban Sewa", priority: 8 },
  { keyword: "Kontrak", type: "PENGELUARAN", targetValue: "Beban Sewa", priority: 7 },
  { keyword: "Marketing", type: "PENGELUARAN", targetValue: "Beban Pemasaran", priority: 7 },
  { keyword: "Iklan", type: "PENGELUARAN", targetValue: "Beban Pemasaran", priority: 7 },
  { keyword: "Ads", type: "PENGELUARAN", targetValue: "Beban Pemasaran", priority: 7 },
  { keyword: "Instagram", type: "PENGELUARAN", targetValue: "Beban Pemasaran", priority: 6 },
  { keyword: "Meta Ads", type: "PENGELUARAN", targetValue: "Beban Pemasaran", priority: 8 },
  { keyword: "3D Print", type: "PENGELUARAN", targetValue: "Bahan & Material Produksi", priority: 7 },
  { keyword: "Filamen", type: "PENGELUARAN", targetValue: "Bahan & Material Produksi", priority: 7 },

  // ── PEMASUKAN ────────────────────────────────────────
  { keyword: "Shopee", type: "PEMASUKAN", targetValue: "[Store] Shopee Ichibot Store", priority: 6 },
  { keyword: "Tokopedia", type: "PEMASUKAN", targetValue: "[Store] Tokopedia Ichibot Store", priority: 6 },
  { keyword: "TikTok", type: "PEMASUKAN", targetValue: "[Store] TikTokShop Ichibot Store", priority: 6 },
  { keyword: "Lazada", type: "PEMASUKAN", targetValue: "[Store] Lazada Ichibot Store", priority: 6 },
  { keyword: "Withdrawal", type: "PEMASUKAN", targetValue: "[Store] Marketplace Withdrawal", priority: 3 },
  { keyword: "Project", type: "PEMASUKAN", targetValue: "[Project] Pendapatan Project", priority: 5 },
  { keyword: "Robotics", type: "PEMASUKAN", targetValue: "[Robotics] Pendapatan Robotics", priority: 6 },
  { keyword: "DP", type: "PEMASUKAN", targetValue: "[Project] Down Payment Project", priority: 6 },
  { keyword: "Pelunasan", type: "PEMASUKAN", targetValue: "[Project] Pelunasan Project", priority: 6 },
  { keyword: "Jasa", type: "PEMASUKAN", targetValue: "[Project] Pendapatan Jasa", priority: 5 },
  { keyword: "Konsultasi", type: "PEMASUKAN", targetValue: "[Project] Konsultasi", priority: 6 },
];

async function main() {
  console.log("🌱 Seeding categorization rules...");

  // Clear existing rules first
  await prisma.categorizationRule.deleteMany();

  const result = await prisma.categorizationRule.createMany({
    data: RULES,
  });

  console.log(`✅ ${result.count} rules berhasil dibuat.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());

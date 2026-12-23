// Persediaan dan HPP (Tahap D). Tanpa stock opname: stok = jumlah dibeli (nota) dikurangi jumlah terjual (penjualan), HPP = rata-rata tertimbang.
// Nota pembelian: baris BARANG ditambah baris BIAYA (ongkir, admin, pajak, diskon negatif). Biaya tambahan dibagi menurut nilai barang dan ikut HPP.
// Pembelian dicatat di jurnal dari transaksi SIGMA (Dr 1-1400 Persediaan); modul ini hanya menghitung HPP (Dr 5-2100 / Cr 1-1400) saat barang terjual.
import type { Prisma, PrismaClient } from "@prisma/client";
import { bulanDariTanggal } from "@/lib/periode";

type Tx = Prisma.TransactionClient | PrismaClient;
const bulatkan = (n: number) => Math.round(n * 100) / 100;

export type HasilHpp = {
  hppBulan: Record<string, number>; // "2026-10" -> HPP bulan itu
  stok: { produkId: string; sku: string; nama: string; tipe: string; qty: number; nilai: number; rata: number }[];
  peringatan: string[];
  totalPembelian: number; // nilai barang+biaya semua nota (setelah pembagian biaya)
};

type Event =
  | { t: "beli"; tgl: number; produkId: string; qty: number; nilai: number }
  | { t: "jual"; tgl: number; produkId: string; qty: number; ket: string };

/** Biaya tambahan nota dibagi ke baris BARANG menurut nilai barang; hasilnya nilai per baris BARANG (sudah termasuk biaya, pajak, diskon). */
export function nilaiMendarat(baris: { jenis: string; jumlah: number }[]): number[] {
  const barang = baris.filter((b) => b.jenis === "BARANG");
  const totalBarang = barang.reduce((s, b) => s + b.jumlah, 0);
  const biaya = baris.filter((b) => b.jenis !== "BARANG").reduce((s, b) => s + b.jumlah, 0);
  return barang.map((b) => bulatkan(totalBarang > 0 ? b.jumlah + (biaya * b.jumlah) / totalBarang : b.jumlah));
}

export async function hitungHpp(tx: Tx, companyId: string): Promise<HasilHpp> {
  const [produk, nota, jual] = await Promise.all([
    tx.produk.findMany({ where: { companyId }, include: { bom: true } }),
    tx.notaPembelian.findMany({ where: { companyId }, include: { baris: true } }),
    tx.penjualanBaris.findMany({ where: { companyId, produkId: { not: null } }, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] }),
  ]);
  const pid = new Map(produk.map((p) => [p.id, p]));
  const peringatan: string[] = [];
  const events: Event[] = [];
  let totalPembelian = 0;
  for (const n of nota) {
    const baris = n.baris.map((b) => ({ ...b, jumlah: Number(b.jumlah) }));
    const nilai = nilaiMendarat(baris);
    const barang = baris.filter((b) => b.jenis === "BARANG");
    totalPembelian += nilai.reduce((s, x) => s + x, 0);
    barang.forEach((b, i) => {
      if (!b.produkId || !pid.has(b.produkId)) { peringatan.push(`Nota ${n.nomor}: "${b.uraian}" belum terhubung ke produk (SKU tidak dikenal), tidak masuk stok.`); return; }
      events.push({ t: "beli", tgl: n.tanggal.getTime(), produkId: b.produkId, qty: Number(b.qty ?? 0), nilai: nilai[i] });
    });
  }
  for (const j of jual) events.push({ t: "jual", tgl: j.tanggal.getTime(), produkId: j.produkId!, qty: Number(j.qty), ket: `${j.noPesanan ?? ""} ${j.skuMentah}`.trim() });
  events.sort((a, b) => a.tgl - b.tgl || (a.t === "beli" ? -1 : 1) - (b.t === "beli" ? -1 : 1));

  const stok = new Map<string, { qty: number; nilai: number; terakhir: number }>();
  const ambil = (id: string) => stok.get(id) ?? stok.set(id, { qty: 0, nilai: 0, terakhir: 0 }).get(id)!;
  const hppBulan: Record<string, number> = {};
  const sebagai = new Set<string>();
  const catat = (kunci: string, pesan: string) => { if (!sebagai.has(kunci) && peringatan.length < 60) { sebagai.add(kunci); peringatan.push(pesan); } };

  /** Mengurangi stok satu bahan/produk BELI; mengembalikan nilai HPP-nya. */
  const keluarkan = (id: string, qty: number, tgl: number): number => {
    const p = pid.get(id)!;
    if (p.tipe === "STANDAR") return qty * Number(p.biayaStandar ?? 0);
    const s = ambil(id);
    const rata = s.qty > 0 ? s.nilai / s.qty : s.terakhir;
    if (s.qty < qty) catat(`minus-${id}`, `Stok ${p.sku} (${p.nama}) kurang dari yang terjual (stok ${s.qty}, jual ${qty}): nota pembelian belum lengkap. HPP memakai ${s.qty > 0 || s.terakhir > 0 ? "biaya rata-rata terakhir" : "nol (belum ada harga beli)"}.`);
    const hpp = bulatkan(qty * rata);
    s.qty = bulatkan((s.qty - qty) * 10000) / 10000;
    s.nilai = s.qty > 0 ? bulatkan(s.nilai - hpp) : 0;
    void tgl;
    return hpp;
  };

  for (const e of events) {
    if (e.t === "beli") {
      const s = ambil(e.produkId);
      s.qty += e.qty; s.nilai = bulatkan(s.nilai + e.nilai);
      if (e.qty > 0) s.terakhir = e.nilai / e.qty;
      continue;
    }
    const p = pid.get(e.produkId);
    if (!p) continue;
    let hpp = 0;
    if (p.tipe === "BOM") {
      if (p.bom.length > 0) for (const b of p.bom) hpp += keluarkan(b.bahanId, e.qty * Number(b.qty), e.tgl);
      else if (p.biayaStandar != null) hpp = e.qty * Number(p.biayaStandar);
      else catat(`bom-${p.id}`, `Produk ${p.sku} bertipe BOM tetapi belum punya bahan maupun biaya standar: HPP nol.`);
    } else hpp = keluarkan(p.id, e.qty, e.tgl);
    const bln = bulanDariTanggal(new Date(e.tgl));
    hppBulan[bln] = bulatkan((hppBulan[bln] ?? 0) + hpp);
  }
  return {
    hppBulan, peringatan, totalPembelian: bulatkan(totalPembelian),
    stok: produk.map((p) => { const s = stok.get(p.id) ?? { qty: 0, nilai: 0 }; return { produkId: p.id, sku: p.sku, nama: p.nama, tipe: p.tipe, qty: s.qty, nilai: s.nilai, rata: s.qty > 0 ? bulatkan(s.nilai / s.qty) : 0 }; }),
  };
}

/** Mencocokkan nota (belum terhubung) ke satu transaksi pengeluaran SIGMA: nominal sama (selisih <= Rp1) dan tanggal berdekatan (maks 7 hari). */
export async function cocokkanNota(tx: Tx, notaId: string): Promise<{ transaksiId: string | null; alasan: string }> {
  const n = await tx.notaPembelian.findUnique({ where: { id: notaId } });
  if (!n) return { transaksiId: null, alasan: "Nota tidak ditemukan" };
  const hari = 7 * 86400000;
  const kandidat = await tx.transaksi.findMany({
    where: { arah: "KELUAR", mataUang: "IDR", keputusan: { not: "INPUT" }, notaPembelian: null,
      tanggal: { gte: new Date(n.tanggal.getTime() - hari), lte: new Date(n.tanggal.getTime() + hari) },
      nominal: { gte: Number(n.totalNota) - 1, lte: Number(n.totalNota) + 1 } },
  });
  if (kandidat.length === 0) return { transaksiId: null, alasan: "Belum ada transaksi dengan nominal dan tanggal yang cocok" };
  kandidat.sort((a, b) => Math.abs(a.tanggal.getTime() - n.tanggal.getTime()) - Math.abs(b.tanggal.getTime() - n.tanggal.getTime()));
  await tx.notaPembelian.update({ where: { id: notaId }, data: { transaksiId: kandidat[0].id } });
  return { transaksiId: kandidat[0].id, alasan: `Cocok dengan transaksi ${kandidat[0].uraian.slice(0, 50)}` };
}

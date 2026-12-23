// Baris tabel Persediaan: gabungan data katalog (unggahan) dengan hitungan buku (nota dikurangi penjualan).
// Stok dan HPP katalog dipakai bila ada; bila tidak, dipakai hitungan buku. Berlaku untuk lini mana pun.
// Barang yang tetap belum ber-HPP memakai asumsi persen dari harga jual (Pengaturan › HPP Persediaan), bila lininya diisi.
import type { Produk } from "@prisma/client";
import type { HasilHpp } from "@/lib/persediaan";

export type BarisStok = {
  id: string; company: string; sku: string; nama: string; varian: string | null; kategori: string | null; pemasok: string | null; lokasi: string | null; satuan: string;
  induk: boolean; asumsi: boolean; hargaJual: number | null; hpp: number | null; stok: number; stokBuku: number | null; stokPer: Date | null;
  margin: number | null; marginPersen: number | null; nilai: number | null;
};

const angka = (v: { toNumber(): number } | null) => (v === null ? null : v.toNumber());

export function barisStok(produk: Produk[], buku: HasilHpp["stok"], persenHpp: Map<string, number> = new Map()): BarisStok[] {
  const peta = new Map(buku.map((s) => [s.produkId, s]));
  return produk.map((p) => {
    const b = peta.get(p.id);
    const hargaJual = angka(p.hargaJual) || null;
    const hppNyata = angka(p.hpp) || b?.rata || null;
    const persen = persenHpp.get(p.companyId);
    const asumsi = hppNyata === null && hargaJual !== null && persen !== undefined;
    const hpp = asumsi ? Math.round(hargaJual! * persen!) / 100 : hppNyata;
    const katalog = angka(p.stok);
    const stok = katalog ?? b?.qty ?? 0;
    const margin = hargaJual !== null && hpp !== null ? hargaJual - hpp : null;
    return {
      id: p.id, company: p.companyId, sku: p.sku, nama: p.nama, varian: p.varian, kategori: p.kategori, pemasok: p.pemasok, lokasi: p.lokasi, satuan: p.satuan,
      induk: p.induk, asumsi, hargaJual, hpp, stok, stokBuku: katalog !== null && b && b.qty !== 0 && b.qty !== katalog ? b.qty : null, stokPer: p.stokPer,
      margin, marginPersen: margin !== null ? (margin / hargaJual!) * 100 : null,
      nilai: hpp !== null ? Math.max(stok, 0) * hpp : null,
    };
  });
}

export const SARING = { semua: "Semua", ada: "Ada stok", habis: "Habis / minus", tanpahpp: "Berstok tanpa HPP", asumsi: "HPP asumsi", rugi: "Jual di bawah HPP" } as const;
export type Saring = keyof typeof SARING;

export function saringBaris(baris: BarisStok[], cari: string, saring: Saring): BarisStok[] {
  const k = cari.trim().toLowerCase();
  return baris.filter((b) => {
    if (k && ![b.sku, b.nama, b.varian, b.kategori, b.pemasok, b.lokasi].some((x) => x?.toLowerCase().includes(k))) return false;
    if (saring === "ada") return b.stok > 0;
    if (saring === "habis") return b.stok <= 0;
    if (saring === "tanpahpp") return b.stok > 0 && b.hpp === null && !b.induk;
    if (saring === "asumsi") return b.asumsi;
    if (saring === "rugi") return b.margin !== null && b.margin < 0;
    return true;
  });
}

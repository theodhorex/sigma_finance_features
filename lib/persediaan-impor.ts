// Pembaca Excel/CSV untuk Persediaan: Produk, BoM, Nota Pembelian, dan Penjualan.
// Pembaca "fleksibel": judul kolom berkas dikenali lewat sinonim; Van mengonfirmasi pemetaan SEKALI, lalu pemetaan disimpan
// berdasarkan sidik jari judul kolom, sehingga berkas berikutnya yang berbentuk sama langsung terbaca.
import * as XLSX from "xlsx";
import crypto from "node:crypto";
import { angkaId } from "@/lib/pengaturan";

export type Jenis = "produk" | "bom" | "nota" | "penjualan";
// persis = hanya dikenali bila judul kolom sama persis (agar mis. "Toko Termurah" tidak terbaca sebagai lini).
export type Medan = { id: string; label: string; wajib: boolean; contoh: string; sinonim: string[]; persis?: boolean };

const n = (...x: string[]) => x;
export const MEDAN: Record<Jenis, Medan[]> = {
  produk: [
    { id: "company", label: "Lini bisnis", wajib: false, contoh: "", persis: true, sinonim: n("linibisnis", "lini", "company", "perusahaan", "toko") },
    { id: "sku", label: "SKU", wajib: true, contoh: "KIT-001", sinonim: n("sku", "kodesku", "kodeproduk", "kodebarang", "skuinduk", "nomorreferensisku", "sellersku", "variationsku", "kode") },
    { id: "nama", label: "Nama produk", wajib: true, contoh: "Kit Robot Line Follower", sinonim: n("nama", "namaproduk", "namabarang", "produk", "productname", "barang") },
    { id: "varian", label: "Varian", wajib: false, contoh: "Warna: Merah", persis: true, sinonim: n("varian", "atributvarian", "variasi", "namavariasi") },
    { id: "kategori", label: "Kategori", wajib: false, contoh: "Kit", persis: true, sinonim: n("kategori", "category", "kategoriproduk") },
    { id: "hargaJual", label: "Harga jual (Rp)", wajib: false, contoh: "125000", persis: true, sinonim: n("hargajual", "hargajualefektif", "hargaaktif", "harganormal", "price", "harga") },
    { id: "hpp", label: "HPP per satuan (Rp)", wajib: false, contoh: "55000", persis: true, sinonim: n("hpp", "hppstokfifo", "hargapokok", "modal", "hargamodal", "hargabelirp") },
    { id: "stok", label: "Stok", wajib: false, contoh: "100", persis: true, sinonim: n("stok", "stock", "qty", "jumlahstok", "sisastok") },
    { id: "satuan", label: "Satuan", wajib: false, contoh: "pcs", persis: true, sinonim: n("satuan", "unit", "uom") },
    { id: "pemasok", label: "Pemasok", wajib: false, contoh: "CV Maju", persis: true, sinonim: n("pemasok", "supplier", "vendor") },
    { id: "lokasi", label: "Lokasi / rak", wajib: false, contoh: "A1-01", persis: true, sinonim: n("lokasi", "rak", "gudang", "lokasirak", "kotakrak") },
    { id: "jenisVarian", label: "Induk varian? (variable / induk)", wajib: false, contoh: "", persis: true, sinonim: n("type", "indukvarian") },
    { id: "tipe", label: "Tipe HPP (BELI / BOM / STANDAR)", wajib: false, contoh: "BELI", persis: true, sinonim: n("tipe", "tipehpp") },
    { id: "biayaStandar", label: "Biaya standar (Rp)", wajib: false, contoh: "", persis: true, sinonim: n("biayastandar", "hppstandar", "standarcost") },
  ],
  bom: [
    { id: "company", label: "Lini bisnis", wajib: false, contoh: "", sinonim: n("linibisnis", "lini", "company", "perusahaan") },
    { id: "skuProduk", label: "SKU produk jadi", wajib: true, contoh: "ROBOT-U5", sinonim: n("skuproduk", "produkjadi", "skuinduk", "skuparent", "produk") },
    { id: "skuBahan", label: "SKU bahan", wajib: true, contoh: "PCB-01", sinonim: n("skubahan", "bahan", "komponen", "skukomponen", "material") },
    { id: "qty", label: "Jumlah bahan per 1 produk", wajib: true, contoh: "2", sinonim: n("qty", "jumlah", "kuantitas", "qtyperunit", "pemakaian") },
  ],
  nota: [
    { id: "tanggal", label: "Tanggal", wajib: true, contoh: "2026-10-01", sinonim: n("tanggal", "tgl", "date", "tanggalnota", "tanggalbeli", "tanggaltransaksi") },
    { id: "nomor", label: "No Nota", wajib: true, contoh: "INV-001", sinonim: n("nonota", "nomornota", "nomor", "noinvoice", "invoice", "nofaktur", "notanomor", "nopesanan") },
    { id: "pemasok", label: "Pemasok", wajib: false, contoh: "CV Maju", sinonim: n("pemasok", "supplier", "vendor", "toko", "penjual") },
    { id: "company", label: "Lini bisnis", wajib: false, contoh: "", sinonim: n("linibisnis", "lini", "company", "perusahaan") },
    { id: "jenisBaris", label: "Jenis baris (BARANG / BIAYA)", wajib: false, contoh: "BARANG", sinonim: n("jenisbaris", "jenis", "tipebaris", "kategori", "baris") },
    { id: "sku", label: "SKU", wajib: false, contoh: "KIT-001", sinonim: n("sku", "kodesku", "kodeproduk", "kodebarang") },
    { id: "uraian", label: "Nama barang / keterangan biaya", wajib: true, contoh: "Kit Robot", sinonim: n("uraian", "namabarang", "keterangan", "namaproduk", "barang", "deskripsi", "nama") },
    { id: "qty", label: "Qty", wajib: false, contoh: "100", sinonim: n("qty", "jumlah", "kuantitas", "banyak") },
    { id: "harga", label: "Harga satuan (BARANG) / Jumlah (BIAYA)", wajib: true, contoh: "50000", sinonim: n("harga", "hargasatuan", "hargabeli", "nilai", "nominal", "jumlahrp", "price") },
  ],
  penjualan: [
    { id: "tanggal", label: "Tanggal", wajib: true, contoh: "2026-10-05", sinonim: n("tanggal", "tgl", "date", "tanggalpesanan", "waktupesananselesai", "waktupesanandibuat", "orderdate", "tanggaltransaksi", "createdtime", "waktu") },
    { id: "noPesanan", label: "No Pesanan", wajib: false, contoh: "2410051ABC", sinonim: n("nopesanan", "nomorpesanan", "orderid", "ordernumber", "noorder", "noinvoice", "invoice", "idpesanan") },
    { id: "channel", label: "Channel", wajib: false, contoh: "Shopee", sinonim: n("channel", "marketplace", "platform", "kanal", "sumber") },
    { id: "company", label: "Lini bisnis", wajib: false, contoh: "", sinonim: n("linibisnis", "lini", "company", "perusahaan", "lini", "toko") },
    { id: "sku", label: "SKU", wajib: true, contoh: "KIT-001", sinonim: n("sku", "kodesku", "skuinduk", "nomorreferensisku", "sellersku", "variationsku", "kodeproduk", "kodebarang") },
    { id: "nama", label: "Nama produk", wajib: false, contoh: "Kit Robot", sinonim: n("namaproduk", "nama", "productname", "namabarang", "produk") },
    { id: "qty", label: "Qty", wajib: true, contoh: "2", sinonim: n("qty", "jumlah", "quantity", "kuantitas", "banyak", "jumlahproduk") },
    { id: "harga", label: "Harga satuan (Rp)", wajib: true, contoh: "125000", sinonim: n("harga", "hargasatuan", "hargaawal", "hargajual", "price", "unitprice", "hargasetelahdiskon") },
  ],
};

export const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Template unduhan (xlsx) berisi judul kolom standar dan satu baris contoh. */
export function buatTemplate(jenis: Jenis): Buffer {
  const wb = XLSX.utils.book_new();
  const kolom = MEDAN[jenis];
  const ws = XLSX.utils.aoa_to_sheet([kolom.map((k) => k.label), kolom.map((k) => k.contoh)]);
  ws["!cols"] = kolom.map(() => ({ wch: 26 }));
  XLSX.utils.book_append_sheet(wb, ws, jenis === "nota" ? "Nota" : jenis === "penjualan" ? "Penjualan" : jenis === "bom" ? "BoM" : "Produk");
  const petunjuk: Record<Jenis, string[]> = {
    produk: ["Satu baris per produk. Hanya SKU dan Nama yang wajib.", "Harga jual, HPP, dan Stok adalah data katalog: tampil di Persediaan, tidak membuat jurnal.", "Saat unggah ulang, hanya kolom yang ada di berkas yang diperbarui.", "Tipe: BELI = dibeli jadi (HPP rata-rata dari nota); BOM = dirakit dari bahan (isi sheet/berkas BoM); STANDAR = HPP tetap sebesar Biaya standar.", "Lini bisnis diisi nama lini yang memakai Persediaan (boleh dikosongkan bila lini dipilih saat mengunggah)."],
    bom: ["Satu baris per bahan yang dipakai satu produk jadi.", "Jumlah = banyaknya bahan untuk membuat 1 produk."],
    nota: ["Satu nota = beberapa baris dengan No Nota yang sama.", "Jenis baris BARANG: isi SKU, Qty, Harga satuan.", "Jenis baris BIAYA (ongkir, admin, pajak): isi Keterangan dan Harga = jumlah biaya. Diskon / gratis ongkir ditulis NEGATIF.", "Biaya tambahan dibagi ke barang menurut nilai barang dan ikut HPP.", "Total nota harus sama dengan nominal transaksi pengeluaran; sistem mencocokkannya otomatis."],
    penjualan: ["Satu baris per produk per pesanan.", "Berkas ekspor marketplace boleh diunggah langsung: kolom dikenali otomatis dan Van cukup mengonfirmasi sekali.", "SKU harus sama dengan SKU di menu Produk."],
  };
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(petunjuk[jenis].map((x) => [x])), "Petunjuk");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export type Tabel = { header: string[]; baris: Record<string, unknown>[]; sidik: string };

/** Membaca sheet pertama. Baris judul = baris pertama (dari 10 baris awal) yang punya >= 3 sel teks. */
export function bacaBerkas(isi: Buffer, namaBerkas: string): Tabel {
  const wb = XLSX.read(isi, { type: "buffer", cellDates: false, raw: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error("Berkas tidak punya lembar kerja.");
  const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "", blankrows: false });
  const idx = grid.slice(0, 10).findIndex((r) => r.filter((c) => typeof c === "string" && c.trim() !== "").length >= 3);
  if (idx < 0) throw new Error(`Judul kolom tidak ditemukan di ${namaBerkas}.`);
  const header = (grid[idx] as unknown[]).map((c, i) => String(c ?? "").trim() || `Kolom ${i + 1}`);
  const baris = grid.slice(idx + 1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r as unknown[])[i] ?? ""]))).filter((r) => Object.values(r).some((v) => String(v).trim() !== ""));
  const sidik = crypto.createHash("sha1").update(header.map(norm).join("|")).digest("hex").slice(0, 16);
  return { header, baris, sidik };
}

/** Menebak pemetaan medan -> judul kolom berkas dari sinonim (pencocokan persis dulu, lalu "mengandung"). */
export function tebakPeta(jenis: Jenis, header: string[]): Record<string, string> {
  const peta: Record<string, string> = {};
  const dipakai = new Set<string>();
  for (const pass of [0, 1]) for (const m of MEDAN[jenis]) {
    if (peta[m.id]) continue;
    // urutan sinonim = urutan prioritas bila beberapa kolom cocok
    const bebas = header.filter((x) => !dipakai.has(x));
    const h = pass === 0
      ? [norm(m.label), ...m.sinonim].map((s) => bebas.find((x) => norm(x) === s)).find(Boolean)
      : m.persis ? undefined : bebas.find((x) => m.sinonim.some((s) => s.length >= 4 && norm(x).includes(s)));
    if (h) { peta[m.id] = h; dipakai.add(h); }
  }
  return peta;
}

export const kurang = (jenis: Jenis, peta: Record<string, string>) => MEDAN[jenis].filter((m) => m.wajib && !peta[m.id]).map((m) => m.label);

/** Tanggal dari serial Excel, "2026-10-05", "05/10/2026", atau "05-10-2026 14:30". Serial dipakai apa adanya (tanpa pergeseran zona waktu). */
export function bacaTanggal(v: unknown): Date | null {
  if (typeof v === "number" && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000);
  const t = String(v ?? "").trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return ok(+m[1], +m[2], +m[3]);
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return ok(+m[3], +m[2], +m[1]);
  return null;
}
const ok = (y: number, mo: number, d: number) => { const dt = new Date(Date.UTC(y, mo - 1, d)); return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? dt : null; };

export const angka = (v: unknown): number => (typeof v === "number" ? v : angkaId(String(v ?? "").replace(/rp\.?/gi, "")));
export const teks = (v: unknown): string => String(v ?? "").trim();

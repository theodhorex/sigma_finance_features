// Format transaksi umum: templat Excel sistem, berkas apa pun dengan pemetaan kolom, dan ketik manual.
import * as XLSX from "xlsx";
import crypto from "node:crypto";
import type { ArahTransaksi } from "@prisma/client";
import { bacaAngka, bacaTanggal, normal, teks, type BarisImpor } from "@/lib/impor";

export type MedanTransaksi = { id: string; label: string; wajib: boolean; contoh: [string, string]; sinonim: string[] };
export const MEDAN_TRANSAKSI: MedanTransaksi[] = [
  { id: "tanggal", label: "Tanggal", wajib: true, contoh: ["2026-01-05", "2026-01-06"], sinonim: ["tanggal", "tgl", "date", "tanggaltransaksi"] },
  { id: "jenis", label: "Jenis", wajib: false, contoh: ["Masuk", "Keluar"], sinonim: ["jenis", "tipe", "arah", "type", "dk"] },
  { id: "keterangan", label: "Keterangan", wajib: true, contoh: ["Penjualan tunai", "Bayar listrik"], sinonim: ["keterangan", "uraian", "deskripsi", "description", "nama", "memo"] },
  { id: "kategori", label: "Kategori", wajib: false, contoh: ["Penjualan", "Listrik dan Internet"], sinonim: ["kategori", "category", "linibisnis"] },
  { id: "rekening", label: "Rekening", wajib: true, contoh: ["Bank Utama", "Bank Utama"], sinonim: ["rekening", "akunkas", "bank", "sumberakun", "akuntujuan", "dariakun", "account"] },
  { id: "rekeningKe", label: "Rekening Tujuan", wajib: false, contoh: ["", ""], sinonim: ["rekeningtujuan", "keakun", "kerekening"] },
  { id: "nominal", label: "Nominal", wajib: true, contoh: ["1500000", "350000"], sinonim: ["nominal", "jumlah", "amount", "nilai", "total"] },
  { id: "project", label: "Proyek", wajib: false, contoh: ["", ""], sinonim: ["proyek", "project"] },
  { id: "mataUang", label: "Mata Uang", wajib: false, contoh: ["IDR", "IDR"], sinonim: ["matauang", "currency", "matauangasal"] },
  { id: "catatan", label: "Catatan", wajib: false, contoh: ["", ""], sinonim: ["catatan", "note", "notes"] },
];

export type PetaKolom = Record<string, string>; // id medan -> judul kolom; "_arah" = jenis bawaan bila tidak ada kolom Jenis

export function templatTransaksi(): Buffer {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([MEDAN_TRANSAKSI.map((m) => m.label), MEDAN_TRANSAKSI.map((m) => m.contoh[0]), MEDAN_TRANSAKSI.map((m) => m.contoh[1])]);
  ws["!cols"] = MEDAN_TRANSAKSI.map(() => ({ wch: 20 }));
  XLSX.utils.book_append_sheet(wb, ws, "Transaksi");
  const petunjuk = [
    "Satu baris per transaksi. Hapus dua baris contoh sebelum mengunggah.",
    "Jenis: Masuk, Keluar, atau Pindah (antar rekening; isi Rekening Tujuan).",
    "Nama Rekening harus sama persis dengan Pengaturan › Lini Bisnis & Rekening.",
    "Kategori sebaiknya sama dengan Pengaturan › Kamus Kategori; selain itu transaksi menunggu klasifikasi.",
    "Tanggal: yyyy-mm-dd atau dd/mm/yyyy. Nominal: angka positif.",
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(petunjuk.map((x) => [x])), "Petunjuk");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export type Lembar = { header: string[]; baris: Record<string, unknown>[]; hash: string; sidik: string };

export function bacaLembar(buffer: Buffer): Lembar | { error: string } {
  const wb = XLSX.read(buffer, { type: "buffer", raw: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return { error: "Berkas tidak punya lembar kerja." };
  const baris = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null, raw: true });
  if (!baris.length) return { error: "Tidak ada baris data." };
  const header = Object.keys(baris[0]);
  return {
    header, baris, hash: crypto.createHash("sha256").update(buffer).digest("hex"),
    sidik: crypto.createHash("sha256").update(header.map(normal).sort().join("|")).digest("hex"),
  };
}

export function tebakPeta(header: string[]): PetaKolom {
  const peta: PetaKolom = {};
  const dipakai = new Set<string>();
  for (const m of MEDAN_TRANSAKSI) {
    const h = m.sinonim.map((s) => header.find((x) => !dipakai.has(x) && normal(x) === s)).find(Boolean);
    if (h) { peta[m.id] = h; dipakai.add(h); }
  }
  return peta;
}

/** Berkas memakai judul kolom templat sistem. */
export const berbentukTemplat = (header: string[]) => {
  const h = new Set(header.map(normal));
  return ["tanggal", "jenis", "keterangan", "rekening", "nominal"].every((x) => h.has(x));
};

export const kurangMedan = (peta: PetaKolom) => MEDAN_TRANSAKSI.filter((m) => m.wajib && !peta[m.id]).map((m) => m.label);

const bacaArah = (v: string): ArahTransaksi | null => {
  const k = normal(v);
  if (["masuk", "pemasukan", "kredit", "cr", "k", "income"].includes(k)) return "MASUK";
  if (["keluar", "pengeluaran", "debit", "debet", "db", "d", "expense"].includes(k)) return "KELUAR";
  if (["pindah", "pindahakun", "transfer"].includes(k)) return "PINDAH";
  return null;
};

export type BarisUmum = BarisImpor & { arah: ArahTransaksi };

/** Satu baris (sudah berkunci id medan) -> transaksi, atau alasan ditolak. */
export function bacaBarisUmum(r: Record<string, unknown>, nomor: number, arahBawaan: string): BarisUmum | string {
  const tanggal = bacaTanggal(r.tanggal);
  if (!tanggal) return "Tanggal kosong atau tidak valid";
  let nominal = bacaAngka(r.nominal);
  if (nominal === null || nominal === 0) return "Nominal kosong atau bukan angka";
  const jenisTeks = teks(r.jenis);
  const arah = jenisTeks ? bacaArah(jenisTeks) : bacaArah(arahBawaan) ?? (nominal < 0 ? "KELUAR" : "MASUK");
  if (!arah) return `Jenis "${jenisTeks}" tidak dikenal (Masuk, Keluar, Pindah)`;
  if (nominal < 0 && (jenisTeks || arahBawaan)) return "Nominal harus positif bila jenis sudah ditentukan";
  nominal = Math.abs(nominal);
  const rekening = teks(r.rekening), rekeningKe = teks(r.rekeningKe);
  if (!rekening) return "Rekening kosong";
  if (arah === "PINDAH" && !rekeningKe) return "Rekening Tujuan kosong";
  const uraian = teks(r.keterangan) ?? (arah === "PINDAH" ? `Pindah akun ${rekening} ke ${rekeningKe}` : null);
  if (!uraian) return "Keterangan kosong";
  return {
    arah, baris: nomor, tanggal, uraian, kategori: arah === "PINDAH" ? null : teks(r.kategori), rekening, rekeningKe: arah === "PINDAH" ? rekeningKe : null,
    mataUang: (teks(r.mataUang) ?? "IDR").toUpperCase(), projectMentah: arah === "PINDAH" ? null : teks(r.project), nominal, totalTagihan: null, statusSigma: null, catatan: teks(r.catatan),
  };
}

export function olahUmum(l: Lembar, peta: PetaKolom): { baris: BarisUmum[]; ditolak: { baris: number; alasan: string }[] } {
  const baris: BarisUmum[] = [];
  const ditolak: { baris: number; alasan: string }[] = [];
  l.baris.forEach((r, i) => {
    const isi = Object.fromEntries(MEDAN_TRANSAKSI.map((m) => [m.id, peta[m.id] ? r[peta[m.id]] : null]));
    const h = bacaBarisUmum(isi, i + 2, peta._arah ?? "");
    if (typeof h === "string") ditolak.push({ baris: i + 2, alasan: h }); else baris.push(h);
  });
  return { baris, ditolak };
}

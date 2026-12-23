// Pembaca berkas ekspor SIGMA (Pemasukan, Pengeluaran, Pindah Akun) -> baris Transaksi mentah.
// Prinsip: baris yang tidak valid DITOLAK dengan alasan (tidak diam-diam diganti, mis. tanggal rusak
// tidak boleh menjadi "hari ini").
import crypto from "node:crypto";
import * as XLSX from "xlsx";
import type { ArahTransaksi } from "@prisma/client";
import { bulanDariTanggal, tanggalUtc } from "@/lib/periode";

export type BarisImpor = {
  baris: number;
  tanggal: Date;
  uraian: string;
  kategori: string | null;
  rekening: string;
  rekeningKe: string | null;
  mataUang: string;
  projectMentah: string | null;
  nominal: number;
  totalTagihan: number | null;
  statusSigma: string | null;
  catatan: string | null;
};

export type HasilBaca = {
  arah: ArahTransaksi;
  baris: BarisImpor[];
  ditolak: { baris: number; alasan: string }[];
  periode: string | null;
  hash: string;
  totalBaris: number;
};

export function normal(nilai: string): string {
  return nilai
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function kolom(row: Record<string, unknown>, nama: string[]): unknown {
  const target = nama.map(normal);
  const e = Object.entries(row).find(([k]) => target.includes(normal(k)));
  return e?.[1];
}

export function teks(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

/** dd/mm/yyyy, yyyy-mm-dd, Date, atau nomor seri Excel. Tidak valid -> null (ditolak). */
export function bacaTanggal(v: unknown): Date | null {
  if (v instanceof Date) {
    return Number.isNaN(v.getTime()) ? null : tanggalUtc(v.getFullYear(), v.getMonth() + 1, v.getDate());
  }
  if (typeof v === "number") {
    if (v < 1 || v > 80000) return null;
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000);
    return d;
  }
  const s = String(v ?? "").trim();
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return tanggalUtc(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return tanggalUtc(Number(m[1]), Number(m[2]), Number(m[3]));
  return null;
}

/** Angka biasa atau teks gaya Indonesia ("Rp 1.200.000"). Tidak terbaca -> null. */
export function bacaAngka(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/^rp\s*/i, "").replace(/\s/g, "");
  if (s === "") return null;
  const neg = s.startsWith("-") || (s.startsWith("(") && s.endsWith(")"));
  s = s.replace(/[()-]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^\d+,\d+$/.test(s)) s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

function tentukanArah(headers: string[]): ArahTransaksi | null {
  const h = new Set(headers.map(normal));
  const ada = (...n: string[]) => n.some((x) => h.has(normal(x)));
  if (ada("dari akun") && ada("ke akun")) return "PINDAH";
  if (ada("lini bisnis") && ada("akun tujuan")) return "MASUK";
  if (ada("sumber akun") && ada("kategori")) return "KELUAR";
  return null;
}

export function bacaBerkas(buffer: Buffer, namaFile: string): HasilBaca | { error: string } {
  const hash = crypto.createHash("sha256").update(buffer).digest("hex");
  // tanggal dibaca sebagai teks atau nomor seri Excel (bukan cellDates, yang menggeser tanggal karena zona waktu)
  const wb = XLSX.read(buffer, { type: "buffer", raw: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return { error: "Berkas tidak punya lembar kerja." };
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null, raw: true });
  if (json.length === 0) return { error: "Tidak ada baris data." };
  const arah = tentukanArah(Object.keys(json[0]));
  if (!arah) {
    return {
      error:
        "Format tidak dikenali. Pemasukan harus punya kolom Lini Bisnis dan Akun Tujuan; Pengeluaran: Kategori dan Sumber Akun; Pindah Akun: Dari Akun dan Ke Akun.",
    };
  }

  const baris: BarisImpor[] = [];
  const ditolak: { baris: number; alasan: string }[] = [];
  json.forEach((row, i) => {
    const nomor = i + 2; // baris 1 = judul kolom
    const tanggal = bacaTanggal(kolom(row, ["tanggal", "date"]));
    if (!tanggal) return ditolak.push({ baris: nomor, alasan: "Tanggal kosong atau tidak valid" });

    if (arah === "PINDAH") {
      const dari = teks(kolom(row, ["dari akun"]));
      const ke = teks(kolom(row, ["ke akun"]));
      const nominal = bacaAngka(kolom(row, ["nominal", "jumlah"]));
      if (!dari || !ke) return ditolak.push({ baris: nomor, alasan: "Dari Akun atau Ke Akun kosong" });
      if (nominal === null || nominal <= 0) return ditolak.push({ baris: nomor, alasan: "Nominal kosong atau bukan angka positif" });
      baris.push({
        baris: nomor, tanggal, uraian: `Pindah akun ${dari} ke ${ke}`, kategori: null, rekening: dari, rekeningKe: ke,
        mataUang: teks(kolom(row, ["mata uang asal"])) ?? "IDR", projectMentah: null, nominal, totalTagihan: null,
        statusSigma: null, catatan: teks(kolom(row, ["catatan"])),
      });
      return;
    }

    if (arah === "MASUK") {
      const uraian = teks(kolom(row, ["keterangan"]));
      const diterima = bacaAngka(kolom(row, ["diterima"]));
      const total = bacaAngka(kolom(row, ["total"]));
      const rekening = teks(kolom(row, ["akun tujuan"]));
      if (!uraian) return ditolak.push({ baris: nomor, alasan: "Keterangan kosong" });
      if (!rekening) return ditolak.push({ baris: nomor, alasan: "Akun Tujuan kosong" });
      if (diterima === null || diterima <= 0) return ditolak.push({ baris: nomor, alasan: "Diterima kosong atau bukan angka positif" });
      baris.push({
        baris: nomor, tanggal, uraian, kategori: teks(kolom(row, ["lini bisnis"])), rekening, rekeningKe: null,
        mataUang: teks(kolom(row, ["mata uang"])) ?? "IDR", projectMentah: teks(kolom(row, ["project"])), nominal: diterima,
        totalTagihan: total, statusSigma: teks(kolom(row, ["status"])), catatan: teks(kolom(row, ["catatan"])),
      });
      return;
    }

    const uraian = teks(kolom(row, ["nama", "keterangan"]));
    const nominal = bacaAngka(kolom(row, ["nominal", "jumlah"]));
    const rekening = teks(kolom(row, ["sumber akun"]));
    if (!uraian) return ditolak.push({ baris: nomor, alasan: "Nama kosong" });
    if (!rekening) return ditolak.push({ baris: nomor, alasan: "Sumber Akun kosong" });
    if (nominal === null || nominal <= 0) return ditolak.push({ baris: nomor, alasan: "Nominal kosong atau bukan angka positif" });
    baris.push({
      baris: nomor, tanggal, uraian, kategori: teks(kolom(row, ["kategori"])), rekening, rekeningKe: null,
      mataUang: teks(kolom(row, ["mata uang"])) ?? "IDR", projectMentah: teks(kolom(row, ["project"])), nominal,
      totalTagihan: null, statusSigma: teks(kolom(row, ["status sigma", "status"])), catatan: teks(kolom(row, ["catatan"])),
    });
  });

  // periode batch = bulan yang paling banyak muncul
  const hitung = new Map<string, number>();
  for (const b of baris) hitung.set(bulanDariTanggal(b.tanggal), (hitung.get(bulanDariTanggal(b.tanggal)) ?? 0) + 1);
  const periode = [...hitung.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  void namaFile;
  return { arah, baris, ditolak, periode, hash, totalBaris: json.length };
}

// Generate Report: membuat berkas (xlsx / csv / pdf / json) lalu mengarsipkannya.
//  - Laporan Keuangan, Laba Rugi per Lini, Laporan Tahunan: isi disusun lib/dokumen-laporan.ts, dirender skrip_laporan/render.py.
//  - Buku Besar: semua akun, rinci per transaksi (skrip_laporan/laporan_py.py).
// Tanpa templat luar: nama, logo, dan penandatangan dari Pengaturan. Berkas di data_laporan/, dicatat di ArsipLaporan.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { prisma } from "@/lib/prisma";
import { saringJurnal, ID_ALL, daftarCompany, liniTerkunci } from "@/lib/company";
import { neracaSaldo } from "@/lib/laporan";
import { BULAN_PENCATATAN, labelBulan, rentang } from "@/lib/periode";
import { ambilPengaturanLaporan, jalurLogoLaporan } from "@/lib/pengaturan-laporan";
import { laporanKeuangan, labaRugiPerLini, laporanTahunan, type Dokumen } from "@/lib/dokumen-laporan";

const jalankan = promisify(execFile);
const FOLDER = path.join(process.cwd(), "data_laporan");
const SKRIP = path.join(process.cwd(), "skrip_laporan");

export const JENIS = { LAPORAN_KEUANGAN: "Laporan Keuangan", BUKU_BESAR: "Buku Besar", LABA_RUGI_LINI: "Laba Rugi per Lini", TAHUNAN: "Laporan Tahunan" } as const;
export type JenisLaporan = keyof typeof JENIS;
export const FORMAT = ["xlsx", "csv", "pdf", "json"] as const;
export type FormatLaporan = (typeof FORMAT)[number];
export const MIME: Record<string, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv; charset=utf-8",
  pdf: "application/pdf",
  json: "application/json; charset=utf-8",
};

const bulat = (n: number) => Math.round(n * 100) / 100;
export type BarisBukuBesar = { tgl: string; no: string; ket: string; debit: number; kredit: number; saldo: number };
export type AkunBukuBesar = { kode: string; nama: string; normal: "D" | "K"; saldoAwal: number; saldoAkhir: number; baris: BarisBukuBesar[] };

/** Buku Besar satu bulan: saldo mengikuti sifat normal akun. Gabungan: keterangan diberi nama lini. */
export async function bukuBesar(bulan: string, companyId: string): Promise<AkunBukuBesar[]> {
  const { mulai, berikut } = rentang(bulan);
  const [akun, ns, jurnal, lini] = await Promise.all([
    prisma.akun.findMany({ orderBy: { kode: "asc" } }),
    neracaSaldo(bulan, companyId),
    prisma.jurnal.findMany({ where: { ...saringJurnal(companyId), tanggal: { gte: mulai, lt: berikut } }, orderBy: [{ tanggal: "asc" }, { nomor: "asc" }], include: { baris: { orderBy: { urut: "asc" } } } }),
    daftarCompany(),
  ]);
  const nama = new Map(lini.map((c) => [c.id, c.nama]));
  const awalNet = new Map(ns.baris.map((b) => [b.kode, bulat(b.awalD - b.awalK)]));
  const garis = jurnal.flatMap((j) => j.baris.map((b) => ({
    kode: b.akunKode, tgl: j.tanggal.toISOString().slice(0, 10), no: j.nomor,
    ket: companyId === ID_ALL ? `[${nama.get(j.companyId) ?? j.companyId}] ${j.uraian}` : j.uraian, debit: Number(b.debit), kredit: Number(b.kredit),
  })));
  const hasil: AkunBukuBesar[] = [];
  for (const a of akun) {
    const baris0 = garis.filter((g) => g.kode === a.kode);
    const awal = awalNet.get(a.kode) ?? 0;
    if (baris0.length === 0 && awal === 0) continue;
    const tanda = a.normalBalance === "DEBIT" ? 1 : -1;
    let saldo = bulat(tanda * awal);
    const baris = baris0.map((g) => {
      saldo = bulat(saldo + tanda * (g.debit - g.kredit));
      return { tgl: g.tgl, no: g.no, ket: g.ket, debit: g.debit, kredit: g.kredit, saldo };
    });
    hasil.push({ kode: a.kode, nama: a.nama, normal: tanda === 1 ? "D" : "K", saldoAwal: bulat(tanda * awal), saldoAkhir: saldo, baris });
  }
  return hasil;
}

// ---------------------------------------------------------------- csv

const sel = (v: string | number | null) => {
  let s = v === null ? "" : String(v);
  if (typeof v === "string" && /^[=+\-@]/.test(s)) s = `'${s}`; // teks tidak boleh dibaca sebagai rumus oleh pengolah angka
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (baris: (string | number | null)[][]) => "\ufeff" + baris.map((r) => r.map(sel).join(",")).join("\r\n") + "\r\n";

function csvDokumen(dok: Dokumen[]): string {
  const r: (string | number | null)[][] = [];
  for (const d of dok) {
    r.push([d.judul], [d.periode]);
    for (const b of d.blok) {
      if (b.t !== "tabel") r.push([b.teks]);
      else r.push(b.kolom.map((k) => k.label), ...b.baris.map((x) => x.nilai));
    }
    r.push([]);
  }
  return csv(r);
}

function csvBukuBesar(d: AkunBukuBesar[], awal: string, akhir: string): string {
  const r: (string | number)[][] = [["Kode Akun", "Nama Akun", "Tanggal", "No Jurnal", "Keterangan", "Debit", "Kredit", "Saldo"]];
  for (const a of d) {
    r.push([a.kode, a.nama, awal, "", "Saldo awal", "", "", a.saldoAwal]);
    for (const b of a.baris) r.push([a.kode, a.nama, b.tgl, b.no, b.ket, b.debit || "", b.kredit || "", b.saldo]);
    r.push([a.kode, a.nama, akhir, "", "Saldo akhir", "", "", a.saldoAkhir]);
  }
  return csv(r);
}

// ---------------------------------------------------------------- pembuatan

export type HasilGenerate = { ok: true; id: string; nama: string } | { ok: false; error: string; status: number };
const gagal = (error: string, status = 400): HasilGenerate => ({ ok: false, error, status });

async function pythonJalan(skrip: string, perintah: string, data: object, keluar: string): Promise<void> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "gen-"));
  try {
    const berkasData = path.join(dir, "data.json");
    await fs.writeFile(berkasData, JSON.stringify(data));
    await jalankan("python3", [path.join(SKRIP, skrip), perintah, berkasData, keluar], { timeout: 240000, maxBuffer: 16 * 1024 * 1024 });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

function pesanPython(e: unknown): string {
  const err = e as { stderr?: string; message?: string };
  const baris = (err.stderr ?? "").trim().split("\n").filter(Boolean);
  const akhir = baris[baris.length - 1] ?? err.message ?? "Gagal membuat berkas.";
  return akhir.length > 400 ? akhir.slice(0, 400) : akhir;
}

/** `periode` = "yyyy-mm", atau "yyyy" untuk Laporan Tahunan. */
export async function buatLaporan(jenis: JenisLaporan, format: FormatLaporan, periode: string, companyId: string): Promise<HasilGenerate> {
  if (!(jenis in JENIS)) return gagal("Jenis laporan tidak dikenal.");
  if (!FORMAT.includes(format)) return gagal("Format tidak dikenal.");
  const tahunan = jenis === "TAHUNAN";
  if (tahunan ? !/^\d{4}$/.test(periode) : !BULAN_PENCATATAN.includes(periode)) return gagal("Periode tidak valid.");

  const lini = await daftarCompany();
  const info = lini.find((c) => c.id === companyId);
  if (companyId !== ID_ALL && !info) return gagal("Lini tidak dikenal.");
  const pemilik = jenis === "LABA_RUGI_LINI" ? ID_ALL : companyId;
  const namaLini = pemilik === ID_ALL ? "Gabungan" : lini.find((c) => c.id === pemilik)?.nama ?? pemilik;

  const bulanDicakup = tahunan ? BULAN_PENCATATAN.filter((b) => b.startsWith(`${periode}-`)) : [periode];
  const jurnal = await prisma.jurnal.findMany({ where: { ...saringJurnal(pemilik), periode: { in: bulanDicakup } }, select: { periode: true, companyId: true } });
  const label = tahunan ? `Tahun ${periode}` : labelBulan(periode);
  if (jurnal.length === 0) return gagal(`Belum ada jurnal untuk ${label} (${namaLini}). Impor datanya di Pengaturan › Impor Data, lalu klik Sinkron.`, 409);
  // Final (tanpa watermark) hanya bila semua bulan berjurnal sudah dikunci untuk semua lini yang dicakup.
  let terkunci = true;
  for (const b of new Set(jurnal.map((j) => j.periode))) {
    const k = await liniTerkunci(b);
    if (jurnal.some((j) => j.periode === b && !k.has(j.companyId))) { terkunci = false; break; }
  }

  const [set, logo] = await Promise.all([ambilPengaturanLaporan(pemilik), jalurLogoLaporan(pemilik)]);
  const awal = tahunan ? `${periode}-01-01` : `${periode}-01`;
  const akhirBulanTerakhir = tahunan ? [...new Set(jurnal.map((j) => j.periode))].sort().at(-1)! : periode;
  const akhir = new Date(rentang(akhirBulanTerakhir).berikut.getTime() - 86400000).toISOString().slice(0, 10);
  const parameter = {
    perusahaan: set.namaPerusahaan, entitas: set.namaPerusahaan, alamat: set.alamat, kontak: set.kontak, awal, akhir, kota: set.kota,
    penyusun: set.penyusunNama, jabatanPenyusun: set.penyusunJabatan, direktur: set.direkturNama, jabatanDirektur: set.direkturJabatan,
    draf: !terkunci, footer: terkunci ? "Dokumen final" : "Dokumen draf, belum diaudit",
  };

  const id = crypto.randomUUID();
  const nama = `${JENIS[jenis]} ${jenis === "LABA_RUGI_LINI" ? "" : `${namaLini} `}${label}.${format}`.replace(/[\\/:*?"<>|]/g, "-");
  await fs.mkdir(FOLDER, { recursive: true });
  const keluar = path.join(FOLDER, `${id}.${format}`);

  try {
    if (jenis === "BUKU_BESAR") {
      const buku = await bukuBesar(periode, pemilik);
      if (format === "csv") await fs.writeFile(keluar, csvBukuBesar(buku, awal, akhir));
      else if (format === "json") await fs.writeFile(keluar, JSON.stringify({ jenis: JENIS[jenis], periode, entitas: set.namaPerusahaan, dibuatPada: new Date().toISOString(), akun: buku }, null, 2));
      else await pythonJalan("laporan_py.py", `${format}-buku-besar`, { parameter, logo, bukuBesar: buku }, keluar);
    } else {
      const dokumen = tahunan ? await laporanTahunan(periode, pemilik) : jenis === "LABA_RUGI_LINI" ? await labaRugiPerLini(periode) : await laporanKeuangan(periode, pemilik);
      if (format === "csv") await fs.writeFile(keluar, csvDokumen(dokumen));
      else if (format === "json") await fs.writeFile(keluar, JSON.stringify({ jenis: JENIS[jenis], periode, entitas: set.namaPerusahaan, dibuatPada: new Date().toISOString(), dokumen }, null, 2));
      else await pythonJalan("render.py", format, { parameter, logo, dokumen }, keluar);
    }
  } catch (e) {
    await fs.rm(keluar, { force: true });
    console.error("generate gagal:", e);
    return gagal(pesanPython(e), 500);
  }

  const stat = await fs.stat(keluar);
  await prisma.arsipLaporan.create({ data: { id, jenis, format, bulan: periode, namaFile: nama, berkasPath: path.basename(keluar), ukuran: stat.size, terkunci, companyId: pemilik } });
  return { ok: true, id, nama };
}

// ---------------------------------------------------------------- arsip

export async function bacaArsip(id: string): Promise<{ isi: Buffer; nama: string; tipe: string } | null> {
  const a = await prisma.arsipLaporan.findUnique({ where: { id } });
  if (!a) return null;
  try { return { isi: await fs.readFile(path.join(FOLDER, path.basename(a.berkasPath))), nama: a.namaFile, tipe: MIME[a.format] ?? "application/octet-stream" }; }
  catch { return null; }
}

export async function hapusArsip(id: string): Promise<boolean> {
  const a = await prisma.arsipLaporan.findUnique({ where: { id } });
  if (!a) return false;
  await prisma.arsipLaporan.delete({ where: { id } });
  await fs.rm(path.join(FOLDER, path.basename(a.berkasPath)), { force: true });
  return true;
}

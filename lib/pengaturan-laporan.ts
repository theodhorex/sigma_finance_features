// Identitas untuk keluaran laporan (Pengaturan > Laporan Keuangan): nama perusahaan, alamat, logo, penandatangan.
// Satu baris per company di tabel PengaturanLaporan (id = id lini). Logo disimpan di data_aset/ (nama dibuat server, jenis dicek dari isi berkas).
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import * as React from "react";
import { prisma } from "@/lib/prisma";
import { ID_ALL, idUtama, liniUtama } from "@/lib/company";

const FOLDER_LOGO = path.join(process.cwd(), "data_aset");
export const MAKS_LOGO_BYTE = 2 * 1024 * 1024;

export type IsiPengaturanLaporan = {
  namaPerusahaan: string; alamat: string; kontak: string; kota: string;
  direkturNama: string; direkturJabatan: string; penyusunNama: string; penyusunJabatan: string;
};
export type PengaturanLaporan = IsiPengaturanLaporan & { adaLogo: boolean };

/** Isian awal perusahaan baru: hanya jabatan umum; sisanya diisi pengguna. */
const BAWAAN: IsiPengaturanLaporan = {
  namaPerusahaan: "", alamat: "", kontak: "", kota: "",
  direkturNama: "", direkturJabatan: "Direktur", penyusunNama: "", penyusunJabatan: "Penyusun",
};

export const BATAS: Record<keyof IsiPengaturanLaporan, { label: string; maks: number }> = {
  namaPerusahaan: { label: "Nama perusahaan", maks: 120 },
  alamat: { label: "Alamat", maks: 300 },
  kontak: { label: "Kontak", maks: 150 },
  kota: { label: "Kota penandatanganan", maks: 60 },
  direkturNama: { label: "Nama Direktur Utama", maks: 120 },
  direkturJabatan: { label: "Jabatan Direktur Utama", maks: 80 },
  penyusunNama: { label: "Nama penyusun laporan", maks: 120 },
  penyusunJabatan: { label: "Jabatan penyusun laporan", maks: 80 },
};

/** Lini baru atau gabungan: identitas disalin dari lini utama (nama memakai nama lini). Tanpa logo = kop tulisan. */
async function bawaanUntuk(companyId: string): Promise<IsiPengaturanLaporan> {
  const utama = await liniUtama();
  if (companyId === utama.id) return { ...BAWAAN, namaPerusahaan: utama.nama };
  const u = await baris(utama.id);
  const nama = companyId === ID_ALL ? `${u.namaPerusahaan} (Gabungan)` : (await prisma.company.findUnique({ where: { id: companyId }, select: { nama: true } }))?.nama;
  return {
    namaPerusahaan: nama ?? u.namaPerusahaan, alamat: u.alamat, kontak: u.kontak, kota: u.kota,
    direkturNama: u.direkturNama, direkturJabatan: u.direkturJabatan, penyusunNama: u.penyusunNama, penyusunJabatan: u.penyusunJabatan,
  };
}

async function baris(companyId: string): Promise<NonNullable<Awaited<ReturnType<typeof prisma.pengaturanLaporan.findUnique>>>> {
  const ada = await prisma.pengaturanLaporan.findUnique({ where: { id: companyId } });
  if (ada) return ada;
  // createMany + skipDuplicates: aman bila beberapa permintaan membuat baris awal bersamaan.
  await prisma.pengaturanLaporan.createMany({ data: [{ id: companyId, ...(await bawaanUntuk(companyId)) }], skipDuplicates: true });
  return prisma.pengaturanLaporan.findUniqueOrThrow({ where: { id: companyId } });
}

async function ambilAsli(companyId: string): Promise<PengaturanLaporan> {
  const b = await baris(companyId);
  return {
    namaPerusahaan: b.namaPerusahaan, alamat: b.alamat, kontak: b.kontak, kota: b.kota,
    direkturNama: b.direkturNama, direkturJabatan: b.direkturJabatan, penyusunNama: b.penyusunNama, penyusunJabatan: b.penyusunJabatan,
    adaLogo: Boolean(b.logoPath),
  };
}

// Dipakai beberapa komponen dalam satu halaman: dibaca sekali per permintaan.
const ambilMemo: (companyId: string) => Promise<PengaturanLaporan> = typeof React.cache === "function" ? React.cache(ambilAsli) : ambilAsli;
export const ambilPengaturanLaporan = async (companyId?: string) => ambilMemo(companyId ?? (await idUtama()));

export type Hasil = { ok: true } | { ok: false; error: string; status: number };
const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });

export async function simpanPengaturanLaporan(masuk: Record<string, unknown>, lini?: string): Promise<Hasil> {
  const companyId = lini ?? (await idUtama());
  const data = {} as IsiPengaturanLaporan;
  for (const k of Object.keys(BATAS) as (keyof IsiPengaturanLaporan)[]) {
    const v = typeof masuk[k] === "string" ? (masuk[k] as string).replace(/\s+/g, " ").trim() : "";
    if (!v) return gagal(`${BATAS[k].label} wajib diisi.`);
    if (v.length > BATAS[k].maks) return gagal(`${BATAS[k].label} terlalu panjang (maksimal ${BATAS[k].maks} karakter).`);
    data[k] = v;
  }
  await baris(companyId);
  await prisma.pengaturanLaporan.update({ where: { id: companyId }, data });
  return { ok: true };
}

type Jenis = { tipe: string; ekstensi: string };
/** Logo harus PNG / JPEG / WEBP (SVG tidak dipakai: PDF tidak bisa memuatnya dengan aman). Dikenali dari byte awal. */
function kenali(b: Buffer): Jenis | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { tipe: "image/png", ekstensi: "png" };
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { tipe: "image/jpeg", ekstensi: "jpg" };
  if (b.length > 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return { tipe: "image/webp", ekstensi: "webp" };
  return null;
}

export async function simpanLogo(berkas: File, lini?: string): Promise<Hasil> {
  const companyId = lini ?? (await idUtama());
  if (berkas.size === 0) return gagal("Berkas kosong.");
  if (berkas.size > MAKS_LOGO_BYTE) return gagal(`Logo terlalu besar (maksimal ${MAKS_LOGO_BYTE / 1024 / 1024} MB).`, 413);
  const isi = Buffer.from(await berkas.arrayBuffer());
  const jenis = kenali(isi);
  if (!jenis) return gagal("Jenis berkas tidak didukung. Unggah logo PNG, JPG, atau WEBP.", 415);
  const lama = (await baris(companyId)).logoPath;
  await fs.mkdir(FOLDER_LOGO, { recursive: true });
  const nama = `logo-${crypto.randomBytes(6).toString("hex")}.${jenis.ekstensi}`;
  await fs.writeFile(path.join(FOLDER_LOGO, nama), isi);
  await prisma.pengaturanLaporan.update({ where: { id: companyId }, data: { logoPath: nama, logoTipe: jenis.tipe } });
  if (lama) await fs.rm(path.join(FOLDER_LOGO, path.basename(lama)), { force: true });
  return { ok: true };
}

export async function hapusLogo(lini?: string): Promise<Hasil> {
  const companyId = lini ?? (await idUtama());
  const b = await baris(companyId);
  await prisma.pengaturanLaporan.update({ where: { id: companyId }, data: { logoPath: null, logoTipe: null } });
  if (b.logoPath) await fs.rm(path.join(FOLDER_LOGO, path.basename(b.logoPath)), { force: true });
  return { ok: true };
}

/** Logo untuk ditampilkan: yang diunggah, atau null (tampilan memakai logo bawaan). */
export async function bacaLogo(lini?: string): Promise<{ isi: Buffer; tipe: string } | null> {
  const companyId = lini ?? (await idUtama());
  const b = await baris(companyId);
  if (!b.logoPath || !b.logoTipe) return null;
  try { return { isi: await fs.readFile(path.join(FOLDER_LOGO, path.basename(b.logoPath))), tipe: b.logoTipe }; }
  catch { return null; }
}

/** Jalur logo untuk pembuat laporan: yang diunggah bila ada, selain itu logo bawaan di skrip_laporan/aset. */
export async function jalurLogoLaporan(lini?: string): Promise<string> {
  const companyId = lini ?? (await idUtama());
  const b = await baris(companyId);
  if (b.logoPath) {
    const p = path.join(FOLDER_LOGO, path.basename(b.logoPath));
    try { await fs.access(p); return p; } catch { /* jatuh ke logo bawaan */ }
  }
  return ""; // tanpa logo unggahan = kop tulisan
}

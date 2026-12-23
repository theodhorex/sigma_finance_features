// Dokumen faktur pajak (PDF/gambar): berkas disimpan di folder data_dokumen/faktur, hanya nama dan tipenya di database.
// Nama berkas di disk dibuat server (id faktur + acak), nama asli hanya dipakai saat diunduh. Jenis berkas diperiksa dari isinya, bukan dari ekstensi.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

const FOLDER = path.join(process.cwd(), "data_dokumen", "faktur");
export const MAKS_BYTE = 10 * 1024 * 1024;

type Jenis = { tipe: string; ekstensi: string };
/** Mengenali PDF / PNG / JPEG / WEBP dari byte awalnya. */
function kenali(b: Buffer): Jenis | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return { tipe: "application/pdf", ekstensi: "pdf" };
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { tipe: "image/png", ekstensi: "png" };
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { tipe: "image/jpeg", ekstensi: "jpg" };
  if (b.length > 12 && b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return { tipe: "image/webp", ekstensi: "webp" };
  return null;
}

export type HasilBerkas = { ok: true } | { ok: false; error: string; status: number };
const gagal = (error: string, status = 400): HasilBerkas => ({ ok: false, error, status });
const bersihNama = (n: string) => n.replace(/[\\/\u0000-\u001f"<>|?*]/g, "_").slice(0, 120) || "dokumen";

export async function simpanBerkas(fakturId: string, berkas: File): Promise<HasilBerkas> {
  const f = await prisma.faktur.findUnique({ where: { id: fakturId } });
  if (!f) return gagal("Faktur tidak ditemukan.", 404);
  if (berkas.size === 0) return gagal("Berkas kosong.");
  if (berkas.size > MAKS_BYTE) return gagal(`Berkas terlalu besar (maksimal ${MAKS_BYTE / 1024 / 1024} MB).`, 413);
  const isi = Buffer.from(await berkas.arrayBuffer());
  const jenis = kenali(isi);
  if (!jenis) return gagal("Jenis berkas tidak didukung. Unggah PDF, PNG, JPG, atau WEBP.", 415);

  await fs.mkdir(FOLDER, { recursive: true });
  const nama = `${fakturId}-${crypto.randomBytes(6).toString("hex")}.${jenis.ekstensi}`;
  await fs.writeFile(path.join(FOLDER, nama), isi);
  const lama = f.berkasPath;
  await prisma.faktur.update({ where: { id: fakturId }, data: { berkasNama: bersihNama(berkas.name), berkasPath: nama, berkasTipe: jenis.tipe, berkasUkuran: isi.length } });
  if (lama) await fs.rm(path.join(FOLDER, path.basename(lama)), { force: true });
  return { ok: true };
}

export async function hapusBerkas(fakturId: string): Promise<HasilBerkas> {
  const f = await prisma.faktur.findUnique({ where: { id: fakturId } });
  if (!f) return gagal("Faktur tidak ditemukan.", 404);
  await prisma.faktur.update({ where: { id: fakturId }, data: { berkasNama: null, berkasPath: null, berkasTipe: null, berkasUkuran: null } });
  if (f.berkasPath) await fs.rm(path.join(FOLDER, path.basename(f.berkasPath)), { force: true });
  return { ok: true };
}

/** Isi berkas untuk dilihat/diunduh; null bila faktur tidak punya dokumen. */
export async function bacaBerkas(fakturId: string): Promise<{ isi: Buffer; nama: string; tipe: string } | null> {
  const f = await prisma.faktur.findUnique({ where: { id: fakturId } });
  if (!f?.berkasPath || !f.berkasNama || !f.berkasTipe) return null;
  try { return { isi: await fs.readFile(path.join(FOLDER, path.basename(f.berkasPath))), nama: f.berkasNama, tipe: f.berkasTipe }; }
  catch { return null; }
}

/** Dipakai saat faktur dihapus: ikut menghapus berkasnya dari disk. */
export async function bersihkanBerkasDisk(berkasPath: string | null): Promise<void> {
  if (berkasPath) await fs.rm(path.join(FOLDER, path.basename(berkasPath)), { force: true });
}

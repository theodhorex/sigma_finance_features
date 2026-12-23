// Pengguna, kata sandi (scrypt), dan sesi. Cookie hanya memuat token acak; database menyimpan sidiknya (sha256).
import crypto from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { PeranPengguna } from "@/lib/hak";

export const COOKIE_SESI = "sesi_pembukuan";
const UMUR_SESI_DETIK = 60 * 60 * 24 * 7;
export const MIN_SANDI = 8;

const scrypt = promisify(crypto.scrypt) as (sandi: string, garam: Buffer, panjang: number) => Promise<Buffer>;

export async function hashSandi(sandi: string): Promise<string> {
  const garam = crypto.randomBytes(16);
  return `scrypt$${garam.toString("hex")}$${(await scrypt(sandi, garam, 64)).toString("hex")}`;
}

export async function cocokSandi(sandi: string, tersimpan: string): Promise<boolean> {
  const [, garam, hash] = tersimpan.split("$");
  if (!garam || !hash) return false;
  const a = await scrypt(sandi, Buffer.from(garam, "hex"), 64), b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const sidik = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export type Akun = { id: string; username: string; nama: string; peran: PeranPengguna };

// Saklar untuk pemakaian sendiri: TANPA_LOGIN="1" di .env = semua halaman terbuka sebagai admin.
export const TANPA_LOGIN = process.env.TANPA_LOGIN === "1";
const AKUN_LOKAL: Akun = { id: "lokal", username: "lokal", nama: "Lokal", peran: "ADMIN" };

export async function penggunaDariToken(token: string | undefined): Promise<Akun | null> {
  if (TANPA_LOGIN) return AKUN_LOKAL;
  if (!token) return null;
  const s = await prisma.sesi.findUnique({ where: { id: sidik(token) }, include: { pengguna: true } });
  if (!s || s.kedaluwarsa < new Date() || !s.pengguna.aktif) return null;
  const { id, username, nama, peran } = s.pengguna;
  return { id, username, nama, peran: peran === "ADMIN" ? "ADMIN" : "PENCATAT" };
}

export const penggunaSaatIni = async (): Promise<Akun | null> => penggunaDariToken((await cookies()).get(COOKIE_SESI)?.value);

export async function buatSesi(penggunaId: string, https: boolean): Promise<void> {
  const token = crypto.randomBytes(32).toString("base64url");
  await prisma.sesi.deleteMany({ where: { kedaluwarsa: { lt: new Date() } } });
  await prisma.sesi.create({ data: { id: sidik(token), penggunaId, kedaluwarsa: new Date(Date.now() + UMUR_SESI_DETIK * 1000) } });
  (await cookies()).set(COOKIE_SESI, token, { httpOnly: true, sameSite: "lax", secure: https, path: "/", maxAge: UMUR_SESI_DETIK });
}

export async function akhiriSesi(): Promise<void> {
  const wadah = await cookies();
  const token = wadah.get(COOKIE_SESI)?.value;
  if (token) await prisma.sesi.deleteMany({ where: { id: sidik(token) } });
  wadah.delete(COOKIE_SESI);
}

// ---------------------------------------------------------------- pengaman tebak sandi (di memori, per username)

const gagal = new Map<string, { n: number; sampai: number }>();
export const tertahan = (username: string) => (gagal.get(username)?.sampai ?? 0) > Date.now();
export function catatGagal(username: string) {
  const n = (gagal.get(username)?.n ?? 0) + 1;
  gagal.set(username, { n, sampai: n >= 5 ? Date.now() + 60_000 : 0 });
}
export const hapusGagal = (username: string) => gagal.delete(username);

// ---------------------------------------------------------------- pengelolaan pengguna

export type Hasil = { ok: true; id: string } | { ok: false; error: string; status: number };
const tolak = (error: string, status = 400): Hasil => ({ ok: false, error, status });
const rapi = (v: unknown) => String(v ?? "").trim();
const sandiSah = (s: unknown): s is string => typeof s === "string" && s.length >= MIN_SANDI && s.length <= 200;

export async function buatPengguna(b: Record<string, unknown>, peranPaksa?: PeranPengguna): Promise<Hasil> {
  const username = rapi(b.username).toLowerCase(), nama = rapi(b.nama) || username;
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) return tolak("Nama pengguna 3-40 karakter: huruf kecil, angka, titik, garis bawah, atau strip.");
  if (!sandiSah(b.sandi)) return tolak(`Kata sandi minimal ${MIN_SANDI} karakter.`);
  const peran = peranPaksa ?? (b.peran === "ADMIN" ? "ADMIN" : "PENCATAT");
  if (await prisma.pengguna.findUnique({ where: { username } })) return tolak("Nama pengguna sudah dipakai.", 409);
  const p = await prisma.pengguna.create({ data: { username, nama: nama.slice(0, 100), peran, sandiHash: await hashSandi(b.sandi) } });
  return { ok: true, id: p.id };
}

/** Ubah nama, peran, aktif, atau sandi. Selalu harus tersisa minimal satu admin aktif. */
export async function ubahPengguna(id: string, b: Record<string, unknown>): Promise<Hasil> {
  const lama = await prisma.pengguna.findUnique({ where: { id } });
  if (!lama) return tolak("Pengguna tidak ditemukan.", 404);
  const peran = b.peran === undefined ? lama.peran : b.peran === "ADMIN" ? "ADMIN" : "PENCATAT";
  const aktif = b.aktif === undefined ? lama.aktif : b.aktif === true;
  if (lama.peran === "ADMIN" && lama.aktif && (peran !== "ADMIN" || !aktif)
    && (await prisma.pengguna.count({ where: { peran: "ADMIN", aktif: true, id: { not: id } } })) === 0) {
    return tolak("Harus tersisa minimal satu admin yang aktif.", 409);
  }
  const gantiSandi = typeof b.sandi === "string" && b.sandi !== "";
  if (gantiSandi && !sandiSah(b.sandi)) return tolak(`Kata sandi minimal ${MIN_SANDI} karakter.`);
  await prisma.pengguna.update({
    where: { id },
    data: { nama: rapi(b.nama) || lama.nama, peran, aktif, ...(gantiSandi ? { sandiHash: await hashSandi(b.sandi as string) } : {}) },
  });
  if (gantiSandi || !aktif) await prisma.sesi.deleteMany({ where: { penggunaId: id } }); // sesi lama berakhir
  return { ok: true, id };
}

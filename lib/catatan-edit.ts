// Mengubah teks Catatan atas Laporan Keuangan UNTUK SATU BULAN (bulan lain tetap bawaan) + catatan tambahan buatan sendiri.
// Hanya teks yang boleh diubah; angka dan tabel selalu dari jurnal. Bulan terkunci ditolak.
import { prisma } from "@/lib/prisma";
import { bulanValid } from "@/lib/periode";
import type { Hasil } from "@/lib/pengaturan";
import { bulanTerkunciLini, idUtama, liniAktif, ID_ALL } from "@/lib/company";

const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });
const KUNCI_SAH = /^(umum\.(pembuka|tahap_awal|awal_operasional|saldo_awal|asal_kas|tambahan_modal|lanjutan)|kebijakan\.\d{1,2}|c\d{1,2}\.\d{1,2})$/;
const MAKS_TEKS = 5000, MAKS_JUDUL = 150;

/** Lini pemilik teks: dari permintaan bila sah, selain itu lini utama. */
async function pemilik(companyId: unknown): Promise<string> {
  if (typeof companyId === "string" && (companyId === ID_ALL || (await liniAktif()).some((c) => c.id === companyId))) return companyId;
  return idUtama();
}
async function periksaBulan(bulanMentah: unknown, companyId: string): Promise<{ bulan: string } | Hasil> {
  // "*" = templat untuk semua bulan (tidak terikat kunci).
  if (bulanMentah === "*") return { bulan: "*" };
  const bulan = bulanValid(typeof bulanMentah === "string" ? bulanMentah : undefined);
  if (!bulan) return gagal("Bulan tidak valid (format yyyy-mm).");
  if (companyId !== ID_ALL && (await bulanTerkunciLini(companyId, bulan))) return gagal(`Laporan ${bulan} sudah dikunci. Buka kunci dulu untuk mengubah catatannya.`, 409);
  return { bulan };
}
const teksBersih = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");

/** Menyimpan teks yang diubah untuk bulan ini (menimpa teks bawaan bulan itu saja). */
export async function simpanTeks(bulanMentah: unknown, kunci: unknown, teks: unknown, lini?: unknown): Promise<Hasil> {
  const companyId = await pemilik(lini);
  const b = await periksaBulan(bulanMentah, companyId);
  if ("ok" in b) return b;
  if (typeof kunci !== "string" || !KUNCI_SAH.test(kunci)) return gagal("Bagian teks tidak dikenal.");
  const t = teksBersih(teks);
  if (!t) return gagal("Teks tidak boleh kosong. Untuk kembali ke teks bawaan, pakai tombol Kembalikan ke default.");
  if (t.length > MAKS_TEKS) return gagal(`Teks terlalu panjang (maksimal ${MAKS_TEKS} huruf).`);
  await prisma.catatanTeks.upsert({ where: { companyId_bulan_kunci: { companyId, bulan: b.bulan, kunci } }, update: { teks: t }, create: { companyId, bulan: b.bulan, kunci, teks: t } });
  return { ok: true };
}

/** Mengembalikan satu bagian ke teks bawaan. */
export async function resetTeks(bulanMentah: unknown, kunci: unknown, lini?: unknown): Promise<Hasil> {
  const companyId = await pemilik(lini);
  const b = await periksaBulan(bulanMentah, companyId);
  if ("ok" in b) return b;
  if (typeof kunci !== "string" || !KUNCI_SAH.test(kunci)) return gagal("Bagian teks tidak dikenal.");
  await prisma.catatanTeks.deleteMany({ where: { companyId, bulan: b.bulan, kunci } });
  return { ok: true };
}

function periksaTambahan(judul: unknown, teks: unknown): { judul: string; teks: string } | Hasil {
  const j = teksBersih(judul), t = teksBersih(teks);
  if (!j) return gagal("Judul catatan wajib diisi.");
  if (j.length > MAKS_JUDUL) return gagal(`Judul terlalu panjang (maksimal ${MAKS_JUDUL} huruf).`);
  if (!t) return gagal("Isi catatan wajib diisi.");
  if (t.length > MAKS_TEKS) return gagal(`Isi terlalu panjang (maksimal ${MAKS_TEKS} huruf).`);
  return { judul: j, teks: t };
}

export async function tambahCatatan(bulanMentah: unknown, judul: unknown, teks: unknown, lini?: unknown): Promise<Hasil> {
  const companyId = await pemilik(lini);
  const b = await periksaBulan(bulanMentah, companyId);
  if ("ok" in b) return b;
  const d = periksaTambahan(judul, teks);
  if ("ok" in d) return d;
  const urut = ((await prisma.catatanTambahan.aggregate({ where: { companyId, bulan: b.bulan }, _max: { urut: true } }))._max.urut ?? 0) + 1;
  await prisma.catatanTambahan.create({ data: { companyId, bulan: b.bulan, urut, ...d } });
  return { ok: true };
}

export async function ubahCatatan(id: string, judul: unknown, teks: unknown): Promise<Hasil> {
  const lama = await prisma.catatanTambahan.findUnique({ where: { id } });
  if (!lama) return gagal("Catatan tidak ditemukan.", 404);
  const b = await periksaBulan(lama.bulan, lama.companyId);
  if ("ok" in b) return b;
  const d = periksaTambahan(judul, teks);
  if ("ok" in d) return d;
  await prisma.catatanTambahan.update({ where: { id }, data: d });
  return { ok: true };
}

export async function hapusCatatan(id: string): Promise<Hasil> {
  const lama = await prisma.catatanTambahan.findUnique({ where: { id } });
  if (!lama) return gagal("Catatan tidak ditemukan.", 404);
  const b = await periksaBulan(lama.bulan, lama.companyId);
  if ("ok" in b) return b;
  await prisma.catatanTambahan.delete({ where: { id } });
  return { ok: true };
}

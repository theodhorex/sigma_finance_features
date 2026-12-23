// Tab "Kas dan Bank": saldo akhir bulan per bank/kas, diisi manual tiap bulan (dari mutasi bank / hitung fisik kas).
// Dipakai Cek rekonsiliasi kas di laporan bulanan (lib/cek.ts).
import { BULAN_MULAI, BULAN_PENCATATAN, TAHUN_AWAL, hariSebelum } from "@/lib/periode";
import { prisma } from "@/lib/prisma";
import { parseAngka } from "@/lib/format";
import type { Hasil } from "@/lib/pengaturan";
import { idUtama } from "@/lib/company";

/** 12 bulan tahun buku 2026 (Januari-Desember). */
// Posisi awal (bulan sebelum mulai) + semua bulan pencatatan sampai akhir tahun berjalan.
export const BULAN_SEBELUM_MULAI = hariSebelum(BULAN_MULAI).toISOString().slice(0, 7);
export const BULAN_TAHUN = [BULAN_SEBELUM_MULAI, ...BULAN_PENCATATAN.filter((b) => b <= `${Math.max(TAHUN_AWAL, new Date().getFullYear())}-12`)];
const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });

async function bulanTerkunci(): Promise<Set<string>> {
  return new Set((await prisma.periodeCompany.findMany({ where: { companyId: await idUtama(), status: "TERKUNCI" }, select: { bulan: true } })).map((p) => p.bulan));
}

export type IsianSaldo = { bulan: string; kasBankId: string; saldo: string | number | null };

/** Menyimpan banyak sel sekaligus. Sel kosong (null/"") menghapus saldo. Bulan terkunci ditolak. */
export async function simpanSaldo(isian: IsianSaldo[]): Promise<Hasil> {
  if (!Array.isArray(isian) || isian.length === 0) return gagal("Tidak ada perubahan untuk disimpan.");
  const kunci = await bulanTerkunci();
  const bank = new Set((await prisma.kasBank.findMany({ select: { id: true } })).map((b) => b.id));
  const siap: { bulan: string; kasBankId: string; saldo: number | null }[] = [];
  for (const x of isian) {
    if (!BULAN_TAHUN.includes(x?.bulan)) return gagal(`Bulan "${x?.bulan}" tidak valid.`);
    if (!bank.has(x.kasBankId)) return gagal("Ada kolom bank yang tidak dikenal (mungkin sudah dihapus). Muat ulang halaman.");
    if (kunci.has(x.bulan)) return gagal(`Periode ${x.bulan} sudah dikunci. Buka kunci di Laporan Keuangan dulu.`, 409);
    const kosong = x.saldo === null || String(x.saldo).trim() === "";
    const saldo = kosong ? null : parseAngka(x.saldo);
    if (saldo !== null && !Number.isFinite(saldo)) return gagal(`Angka tidak valid pada ${x.bulan}: "${x.saldo}".`);
    siap.push({ bulan: x.bulan, kasBankId: x.kasBankId, saldo });
  }
  await prisma.$transaction(siap.map((x) => x.saldo === null
    ? prisma.saldoKasBank.deleteMany({ where: { bulan: x.bulan, kasBankId: x.kasBankId } })
    : prisma.saldoKasBank.upsert({ where: { bulan_kasBankId: { bulan: x.bulan, kasBankId: x.kasBankId } }, update: { saldo: x.saldo }, create: { bulan: x.bulan, kasBankId: x.kasBankId, saldo: x.saldo } })));
  return { ok: true };
}

/** Kolom yang bisa ditambah hanya BANK (isian manual). Kas dan dana di rekening lain otomatis, bukan kolom isian. */
function periksaBank(nama: unknown): { nama: string; jenis: "BANK" } | string {
  const n = typeof nama === "string" ? nama.trim() : "";
  if (!n) return "Nama bank wajib diisi.";
  if (n.length > 60) return "Nama terlalu panjang (maksimal 60 huruf).";
  if (/^(kas|dana .* di rekening lain)$/i.test(n)) return `"${n}" sudah ada sebagai kolom otomatis dan tidak bisa dibuat manual.`;
  return { nama: n, jenis: "BANK" };
}

const duplikat = (e: unknown) => (e as { code?: string })?.code === "P2002" || /duplicate entry/i.test(e instanceof Error ? e.message : "");

export async function tambahBank(nama: unknown): Promise<Hasil> {
  const d = periksaBank(nama);
  if (typeof d === "string") return gagal(d);
  const urut = ((await prisma.kasBank.aggregate({ _max: { urut: true } }))._max.urut ?? 0) + 1;
  try { await prisma.kasBank.create({ data: { ...d, urut } }); return { ok: true }; }
  catch (e) { if (duplikat(e)) return gagal(`"${d.nama}" sudah ada.`, 409); throw e; }
}

export async function ubahBank(id: string, nama: unknown): Promise<Hasil> {
  const d = periksaBank(nama);
  if (typeof d === "string") return gagal(d);
  try { await prisma.kasBank.update({ where: { id }, data: d }); return { ok: true }; }
  catch (e) {
    if (duplikat(e)) return gagal(`"${d.nama}" sudah ada.`, 409);
    if ((e as { code?: string })?.code === "P2025") return gagal("Kolom tidak ditemukan.", 404);
    throw e;
  }
}

/** Menghapus kolom beserta seluruh saldonya. Ditolak bila ada saldo di bulan yang sudah dikunci. */
export async function hapusBank(id: string): Promise<Hasil> {
  const ada = await prisma.kasBank.findUnique({ where: { id } });
  if (!ada) return gagal("Kolom tidak ditemukan.", 404);
  const kunci = [...(await bulanTerkunci())];
  if (kunci.length && (await prisma.saldoKasBank.count({ where: { kasBankId: id, bulan: { in: kunci } } })) > 0)
    return gagal(`"${ada.nama}" punya saldo di bulan yang sudah dikunci, jadi tidak bisa dihapus.`, 409);
  await prisma.$transaction([prisma.saldoKasBank.deleteMany({ where: { kasBankId: id } }), prisma.kasBank.delete({ where: { id } })]);
  return { ok: true };
}

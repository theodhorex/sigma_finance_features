// Jurnal Umum (Tahap 69 Langkah 5) = fitur Koreksi yang diperluas: entri manual bergaya T-account untuk hal di luar
// cashflow SIGMA (penyesuaian, akrual, dst.). Satu entri = satu lini + banyak baris debit/kredit dengan total debit = total kredit.
// Koreksi lama (satu debit + satu kredit + nominal, tanpa baris) tetap dibaca apa adanya.
// Entri manual jadi jurnal bersumber KOREKSI saat Sinkron; jurnal bulan terkunci dibekukan seperti jurnal lain.
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { BULAN_PENCATATAN, bulanDariTanggal, labelBulan, tanggalUtc } from "@/lib/periode";
import { parseAngka } from "@/lib/format";
import type { JurnalSpec } from "@/lib/jurnal-tipe";
import { bulanTerkunciLini, daftarCompany, idUtama } from "@/lib/company";
import type { Hasil } from "@/lib/pengaturan";

type Tx = Prisma.TransactionClient | PrismaClient;
const bulatkan = (n: number) => Math.round(n * 100) / 100;

/** Jurnal dari entri Koreksi/Jurnal Umum satu lini untuk satu bulan. */
export async function jurnalKoreksi(tx: Tx, companyId: string, bulan: string): Promise<(JurnalSpec & { aturanId: string | null })[]> {
  const kor = await tx.koreksi.findMany({ where: { companyId, periode: bulan }, include: { baris: { orderBy: { urut: "asc" } } }, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] });
  return kor.map((c, i) => ({
    tanggal: c.tanggal, uraian: c.uraian, sumber: "KOREKSI" as const, sumberId: c.id, urutDalamSumber: i + 1, aturanId: c.aturanId,
    baris: c.baris.length
      ? c.baris.map((b) => ({ akunKode: b.akunKode, debit: bulatkan(Number(b.debit)), kredit: bulatkan(Number(b.kredit)) }))
      : [{ akunKode: c.akunDebitKode!, debit: bulatkan(Number(c.nominal)), kredit: 0 }, { akunKode: c.akunKreditKode!, debit: 0, kredit: bulatkan(Number(c.nominal)) }],
  }));
}

// ---------------------------------------------------------------- entri manual (CRUD)
export type BarisIsian = { akunKode?: unknown; debit?: unknown; kredit?: unknown; keterangan?: unknown };
export type IsianJurnalUmum = { aturanId?: unknown; companyId?: unknown; tanggal?: unknown; uraian?: unknown; alasan?: unknown; baris?: unknown };
type Data = { aturanId: string | null; companyId: string; tanggal: Date; periode: string; uraian: string; alasan: string; baris: { urut: number; akunKode: string; debit: number; kredit: number; keterangan: string | null }[] };
const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });
const teks = (v: unknown) => (typeof v === "string" ? v.trim() : "");
export type HasilSimpan = Hasil | { ok: true; peringatan?: string };

async function periksa(b: IsianJurnalUmum): Promise<{ data: Data } | { error: string }> {
  const companyId = teks(b.companyId) || (await idUtama());
  if (!(await daftarCompany()).some((c) => c.id === companyId && c.aktif)) return { error: "Lini usaha tidak valid." };
  const aturanId = teks(b.aturanId) || null;
  if (aturanId && !(await prisma.aturanAlokasi.findUnique({ where: { id: aturanId } }))) return { error: "Aturan alokasi tidak ditemukan." };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks(b.tanggal));
  const tanggal = m ? tanggalUtc(Number(m[1]), Number(m[2]), Number(m[3])) : null;
  if (!tanggal) return { error: "Tanggal tidak valid." };
  const periode = bulanDariTanggal(tanggal);
  if (!BULAN_PENCATATAN.includes(periode)) return { error: `Tanggal harus dalam periode pencatatan (sejak ${labelBulan(BULAN_PENCATATAN[0])}).` };
  const uraian = teks(b.uraian), alasan = teks(b.alasan);
  if (!uraian) return { error: "Nama transaksi (uraian) wajib diisi." };
  if (uraian.length > 190) return { error: "Uraian terlalu panjang (maksimal 190 huruf)." };
  if (!alasan) return { error: "Alasan wajib diisi (jejak audit)." };
  if (!Array.isArray(b.baris) || b.baris.length < 2) return { error: "Isi minimal dua baris (satu debit dan satu kredit)." };
  if (b.baris.length > 40) return { error: "Maksimal 40 baris per entri." };
  const baris: Data["baris"] = [];
  for (const [i, r] of (b.baris as BarisIsian[]).entries()) {
    const akunKode = teks(r.akunKode);
    const debit = r.debit === "" || r.debit == null ? 0 : parseAngka(r.debit), kredit = r.kredit === "" || r.kredit == null ? 0 : parseAngka(r.kredit);
    if (!akunKode) return { error: `Baris ${i + 1}: akun wajib dipilih.` };
    if (!Number.isFinite(debit) || !Number.isFinite(kredit) || debit < 0 || kredit < 0) return { error: `Baris ${i + 1}: debit/kredit harus angka 0 atau lebih.` };
    if ((debit > 0) === (kredit > 0)) return { error: `Baris ${i + 1}: isi salah satu, debit atau kredit (bukan keduanya, bukan kosong).` };
    baris.push({ urut: i + 1, akunKode, debit: bulatkan(debit), kredit: bulatkan(kredit), keterangan: teks(r.keterangan).slice(0, 190) || null });
  }
  const d = bulatkan(baris.reduce((t, x) => t + x.debit, 0)), k = bulatkan(baris.reduce((t, x) => t + x.kredit, 0));
  if (d !== k) return { error: `Debit (${d.toLocaleString("id-ID")}) belum sama dengan kredit (${k.toLocaleString("id-ID")}); selisih ${bulatkan(Math.abs(d - k)).toLocaleString("id-ID")}.` };
  if (d <= 0) return { error: "Nominal harus lebih dari 0." };
  const kode = [...new Set(baris.map((x) => x.akunKode))];
  const ada = await prisma.akun.findMany({ where: { kode: { in: kode } }, select: { kode: true, aktif: true } });
  const tak = kode.find((x) => !ada.some((a) => a.kode === x));
  if (tak) return { error: `Akun ${tak} tidak ada di bagan akun.` };
  const mati = ada.find((a) => !a.aktif);
  if (mati) return { error: `Akun ${mati.kode} tidak aktif.` };
  return { data: { aturanId, companyId, tanggal, periode, uraian, alasan, baris } };
}

/** Peringatan (tidak menolak) bila jurnal otomatis lini itu pada tanggal yang sama sudah bernominal sama: tanda kemungkinan ganda. */
async function cekGanda(d: Data, kecualiId?: string): Promise<string | undefined> {
  const total = bulatkan(d.baris.reduce((t, x) => t + x.debit, 0));
  const mirip = await prisma.jurnal.findMany({ where: { companyId: d.companyId, tanggal: d.tanggal, NOT: { sumber: "KOREKSI" }, ...(kecualiId ? { NOT: { sumberId: kecualiId } } : {}) }, include: { baris: true } });
  const hit = mirip.find((j) => Math.abs(j.baris.reduce((t, x) => t + Number(x.debit), 0) - total) < 0.005);
  return hit ? `Perhatian: sudah ada jurnal otomatis ${hit.nomor} ("${hit.uraian.slice(0, 60)}") pada tanggal dan nominal yang sama. Pastikan entri ini tidak menggandakannya.` : undefined;
}

export async function tambahJurnalUmum(b: IsianJurnalUmum): Promise<HasilSimpan> {
  const r = await periksa(b);
  if ("error" in r) return gagal(r.error);
  const k = await bulanTerkunciLini(r.data.companyId, r.data.periode);
  if (k) return gagal(`Periode ${k} sudah dikunci. Buka kunci dulu.`, 409);
  const { baris, ...kepala } = r.data;
  await prisma.koreksi.create({ data: { ...kepala, baris: { create: baris } } });
  return { ok: true, peringatan: await cekGanda(r.data) };
}

export async function ubahJurnalUmum(id: string, b: IsianJurnalUmum): Promise<HasilSimpan> {
  const lama = await prisma.koreksi.findUnique({ where: { id }, include: { baris: true } });
  if (!lama) return gagal("Entri tidak ditemukan (mungkin sudah dihapus).", 404);
  if (!lama.baris.length) return gagal("Ini koreksi bentuk lama (satu debit satu kredit, hasil migrasi V6/V7); tidak diubah dari sini.", 409);
  const r = await periksa(b);
  if ("error" in r) return gagal(r.error);
  if (r.data.companyId !== lama.companyId) return gagal("Lini usaha entri tidak bisa dipindah. Hapus lalu buat ulang di lini yang benar.", 409);
  const k = await bulanTerkunciLini(lama.companyId, lama.periode, r.data.periode);
  if (k) return gagal(`Periode ${k} sudah dikunci. Buka kunci dulu.`, 409);
  const { baris, companyId: _c, ...kepala } = r.data; void _c;
  await prisma.$transaction([prisma.koreksiBaris.deleteMany({ where: { koreksiId: id } }), prisma.koreksi.update({ where: { id }, data: { ...kepala, baris: { create: baris } } })]);
  return { ok: true, peringatan: await cekGanda(r.data, id) };
}

export async function hapusJurnalUmum(id: string): Promise<Hasil> {
  const lama = await prisma.koreksi.findUnique({ where: { id }, include: { baris: true } });
  if (!lama) return gagal("Entri tidak ditemukan (mungkin sudah dihapus).", 404);
  if (!lama.baris.length) return gagal("Ini koreksi bentuk lama (hasil migrasi V6/V7); tidak dihapus dari sini.", 409);
  const k = await bulanTerkunciLini(lama.companyId, lama.periode);
  if (k) return gagal(`Periode ${k} sudah dikunci. Buka kunci dulu.`, 409);
  await prisma.koreksi.delete({ where: { id } });
  return { ok: true };
}


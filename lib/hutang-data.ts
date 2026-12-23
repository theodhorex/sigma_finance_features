// Data menu Hutang: gabungan (a) transaksi yang dikenali mesin sebagai hutang lewat kata kunci dan (b) catatan manual.
// Saldo hutang = akun peran Utang Pinjaman (pinjaman menambah, pembayaran mengurangi).
import { prisma } from "@/lib/prisma";
import { BULAN_PENCATATAN, bulanDariTanggal, labelBulan, rentang, tanggalUtc } from "@/lib/periode";
import { parseAngka } from "@/lib/format";
import { pihakDariUraian } from "@/lib/hutang";
import type { Hasil } from "@/lib/pengaturan";
import { bulanTerkunciLini, daftarCompany, idUtama } from "@/lib/company";
import { muatPeran } from "@/lib/peran";

export type BarisHutang = {
  id: string; sumber: "OTOMATIS" | "MANUAL"; tanggal: Date; pihak: string; uraian: string; jenis: "PINJAMAN" | "PEMBAYARAN";
  jumlah: number; jatuhTempo: Date | null; kata: string | null; rekening: string | null; akunLawan: string | null; catatan: string; companyId: string;
};

/**
 * Semua catatan hutang satu lini berurutan menurut tanggal (otomatis dari transaksi + manual). companyId "all" = semua lini.
 * Lini utama: transaksi Input; lini lain: transaksi yang dipilah ke lini itu.
 */
export async function daftarHutang(liniPilihan?: string): Promise<BarisHutang[]> {
  const utama = await idUtama(), companyId = liniPilihan || utama;
  const semua = companyId === "all";
  const [otomatis, manual] = await Promise.all([
    prisma.transaksi.findMany({ where: { hutangJenis: { not: null }, ...(semua ? {} : companyId === utama ? { keputusan: "INPUT" } : { keputusan: { not: "INPUT" }, companyId }) }, orderBy: [{ tanggal: "asc" }, { baris: "asc" }] }),
    prisma.hutangManual.findMany({ where: semua ? {} : { companyId }, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] }),
  ]);
  const baris: BarisHutang[] = [
    ...otomatis.map((t): BarisHutang => ({
      id: t.id, sumber: "OTOMATIS", tanggal: t.tanggal, pihak: pihakDariUraian(t.uraian, t.hutangKata), uraian: t.uraian, jenis: t.hutangJenis!,
      jumlah: Number(t.nominal), jatuhTempo: null, kata: t.hutangKata, rekening: t.rekening, akunLawan: null, catatan: t.catatan ?? "", companyId: t.keputusan === "INPUT" ? utama : t.companyId ?? "belum",
    })),
    ...manual.map((m): BarisHutang => ({
      id: m.id, sumber: "MANUAL", tanggal: m.tanggal, pihak: m.pihak, uraian: m.uraian, jenis: m.jenis, jumlah: Number(m.jumlah),
      jatuhTempo: m.jatuhTempo, kata: null, rekening: null, akunLawan: m.akunLawanKode, catatan: m.catatan ?? "", companyId: m.companyId,
    })),
  ];
  return baris.sort((a, b) => a.tanggal.getTime() - b.tanggal.getTime());
}

// ---------------------------------------------------------------- catatan manual (CRUD)
export type IsianHutang = { companyId?: unknown; jenis?: unknown; tanggal?: unknown; pihak?: unknown; uraian?: unknown; jumlah?: unknown; akunLawan?: unknown; jatuhTempo?: unknown; catatan?: unknown };
const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });
const teks = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const tanggalDari = (v: unknown): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks(v));
  return m ? tanggalUtc(Number(m[1]), Number(m[2]), Number(m[3])) : null;
};

type DataHutang = { companyId: string; jenis: "PINJAMAN" | "PEMBAYARAN"; tanggal: Date; pihak: string; uraian: string; jumlah: number; akunLawanKode: string; jatuhTempo: Date | null; catatan: string | null };
async function periksa(b: IsianHutang): Promise<{ data: DataHutang } | { error: string }> {
  const jenis = b.jenis === "PINJAMAN" || b.jenis === "PEMBAYARAN" ? b.jenis : null;
  if (!jenis) return { error: "Jenis harus Pinjaman diterima atau Pembayaran hutang." };
  const tanggal = tanggalDari(b.tanggal);
  if (!tanggal) return { error: "Tanggal tidak valid." };
  const awal = rentang(BULAN_PENCATATAN[0]).mulai, akhir = rentang(BULAN_PENCATATAN[BULAN_PENCATATAN.length - 1]).berikut;
  if (tanggal < awal || tanggal >= akhir) return { error: `Tanggal harus dalam periode pencatatan (sejak ${labelBulan(BULAN_PENCATATAN[0])}). Hutang yang sudah ada sebelumnya termasuk saldo awal.` };
  const pihak = teks(b.pihak), uraian = teks(b.uraian);
  if (!pihak) return { error: "Nama pihak (kreditur) wajib diisi." };
  if (pihak.length > 150) return { error: "Nama pihak terlalu panjang (maksimal 150 huruf)." };
  if (!uraian) return { error: "Uraian wajib diisi." };
  if (uraian.length > 150) return { error: "Uraian terlalu panjang (maksimal 150 huruf)." };
  const jumlah = parseAngka(b.jumlah);
  if (!Number.isFinite(jumlah) || jumlah <= 0) return { error: "Jumlah harus angka lebih dari 0." };
  const utama = await idUtama(), companyId = teks(b.companyId) || utama;
  if (!(await daftarCompany()).some((c) => c.id === companyId && c.aktif && c.fiturHutang)) return { error: "Lini usaha tidak valid, atau fitur Hutang lini itu dimatikan." };
  const P = await muatPeran(prisma);
  const akunLawan = teks(b.akunLawan) || P("KAS", companyId);
  const kasLain = (await daftarCompany()).find((c) => c.id !== companyId && P.cari("KAS", c.id) === akunLawan && P.cari("KAS", companyId) !== akunLawan);
  if (kasLain) return { error: `Akun ${akunLawan} adalah kas ${kasLain.nama}. Pakai akun kas lini yang dipilih.` };
  if (akunLawan === P.cari("UTANG_PINJAMAN", companyId)) return { error: "Akun lawan tidak boleh sama dengan akun hutang." };
  if (!(await prisma.akun.findUnique({ where: { kode: akunLawan } }))) return { error: `Akun ${akunLawan} tidak ada.` };
  const jt = teks(b.jatuhTempo);
  const jatuhTempo = jt ? tanggalDari(jt) : null;
  if (jt && !jatuhTempo) return { error: "Tanggal jatuh tempo tidak valid." };
  return { data: { companyId, jenis, tanggal, pihak, uraian, jumlah, akunLawanKode: akunLawan, jatuhTempo, catatan: teks(b.catatan) || null } };
}

const bulanTerkunci = (companyId: string, ...tgl: Date[]) => bulanTerkunciLini(companyId, ...tgl.map(bulanDariTanggal));

export async function tambahHutang(b: IsianHutang): Promise<Hasil> {
  const r = await periksa(b);
  if ("error" in r) return gagal(r.error);
  const k = await bulanTerkunci(r.data.companyId, r.data.tanggal);
  if (k) return gagal(`Periode ${k} sudah dikunci. Buka kunci dulu.`, 409);
  await prisma.hutangManual.create({ data: r.data });
  return { ok: true };
}

export async function ubahHutang(id: string, b: IsianHutang): Promise<Hasil> {
  const lama = await prisma.hutangManual.findUnique({ where: { id } });
  if (!lama) return gagal("Catatan tidak ditemukan (mungkin sudah dihapus).", 404);
  const r = await periksa(b);
  if ("error" in r) return gagal(r.error);
  if (lama.companyId !== r.data.companyId) return gagal("Lini usaha catatan tidak bisa dipindah. Hapus lalu buat ulang di lini yang benar.", 409);
  const k = await bulanTerkunci(lama.companyId, lama.tanggal, r.data.tanggal);
  if (k) return gagal(`Periode ${k} sudah dikunci. Buka kunci dulu.`, 409);
  await prisma.hutangManual.update({ where: { id }, data: r.data });
  return { ok: true };
}

export async function hapusHutang(id: string): Promise<Hasil> {
  const lama = await prisma.hutangManual.findUnique({ where: { id } });
  if (!lama) return gagal("Catatan tidak ditemukan (mungkin sudah dihapus).", 404);
  const k = await bulanTerkunci(lama.companyId, lama.tanggal);
  if (k) return gagal(`Periode ${k} sudah dikunci. Buka kunci dulu.`, 409);
  await prisma.hutangManual.delete({ where: { id } });
  return { ok: true };
}

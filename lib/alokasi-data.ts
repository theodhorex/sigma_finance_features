// Aturan Alokasi: simpan, hapus, dan pratinjau (Pengaturan > Alokasi). Validasi di server.
import { prisma } from "@/lib/prisma";
import { BULAN_PENCATATAN, rentang } from "@/lib/periode";
import { liniAktif } from "@/lib/company";
import { bagiAturan, type Aturan } from "@/lib/alokasi";
import { pendapatanBulan } from "@/lib/company-engine";
import { parseAngka } from "@/lib/format";
import type { Hasil } from "@/lib/pengaturan";

export type IsianAturan = { nama?: unknown; dasar?: unknown; mulai?: unknown; aktif?: unknown; porsi?: unknown };
const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });
const teks = (v: unknown) => (typeof v === "string" ? v.trim() : "");

type Data = { nama: string; dasar: "PERSEN" | "PENDAPATAN"; mulai: string; aktif: boolean; porsi: { companyId: string; persen: number; urut: number }[] };

async function periksa(b: IsianAturan): Promise<{ data: Data } | { error: string }> {
  const nama = teks(b.nama), dasar = b.dasar === "PENDAPATAN" ? "PENDAPATAN" as const : b.dasar === "PERSEN" ? "PERSEN" as const : null;
  if (!nama || nama.length > 60) return { error: "Nama aturan wajib diisi (maksimal 60 huruf)." };
  if (!dasar) return { error: "Dasar pembagian harus Persen tetap atau Porsi pendapatan." };
  const mulai = teks(b.mulai);
  if (mulai && !BULAN_PENCATATAN.includes(mulai)) return { error: "Bulan mulai berlaku tidak valid." };
  const sah = new Set((await liniAktif()).map((c) => c.id));
  // Urutan daftar = urutan pembagian; lini TERAKHIR menerima sisa pembulatan.
  const porsi = (Array.isArray(b.porsi) ? b.porsi : []).map((x: { companyId?: unknown; persen?: unknown }, urut) => ({
    companyId: teks(x?.companyId), persen: dasar === "PERSEN" ? (typeof x?.persen === "number" ? x.persen : parseAngka(String(x?.persen ?? "").replace("%", ""))) : 0, urut,
  }));
  if (porsi.length < 2) return { error: "Pilih minimal dua lini penerima." };
  if (porsi.some((x) => !sah.has(x.companyId))) return { error: "Ada lini penerima yang tidak dikenal atau nonaktif." };
  if (new Set(porsi.map((x) => x.companyId)).size !== porsi.length) return { error: "Satu lini hanya boleh sekali." };
  if (dasar === "PERSEN") {
    if (porsi.some((x) => !Number.isFinite(x.persen) || x.persen <= 0)) return { error: "Persen tiap lini harus lebih dari 0." };
    const jumlah = porsi.reduce((t, x) => t + x.persen, 0);
    if (Math.abs(jumlah - 100) > 0.0001) return { error: `Jumlah persen harus tepat 100 (sekarang ${Math.round(jumlah * 10000) / 10000}).` };
  }
  return { data: { nama, dasar, mulai, aktif: b.aktif !== false, porsi } };
}

const bentrok = (e: unknown) => (e as { code?: string })?.code === "P2002";

export async function simpanAturan(b: IsianAturan, id: string | null): Promise<Hasil> {
  const r = await periksa(b);
  if ("error" in r) return gagal(r.error);
  const { porsi, ...kepala } = r.data;
  try {
    if (id) await prisma.$transaction([prisma.alokasiPorsi.deleteMany({ where: { aturanId: id } }), prisma.aturanAlokasi.update({ where: { id }, data: { ...kepala, porsi: { create: porsi } } })]);
    else await prisma.aturanAlokasi.create({ data: { ...kepala, porsi: { create: porsi } } });
    return { ok: true };
  } catch (e) {
    if (bentrok(e)) return gagal("Sudah ada aturan bernama itu.", 409);
    throw e;
  }
}

export async function hapusAturan(id: string): Promise<Hasil> {
  const a = await prisma.aturanAlokasi.findUnique({ where: { id }, include: { _count: { select: { kamus: true, sewa: true } } } });
  if (!a) return gagal("Aturan tidak ditemukan.", 404);
  const koreksi = await prisma.koreksi.count({ where: { aturanId: id } });
  if (a._count.kamus + a._count.sewa + koreksi > 0) return gagal(`Aturan masih dipakai (${a._count.kamus} kategori, ${a._count.sewa} sewa, ${koreksi} jurnal umum). Lepas dulu, atau nonaktifkan aturannya.`, 409);
  await prisma.aturanAlokasi.delete({ where: { id } });
  return { ok: true };
}

export type Pratinjau = { bulan: string; total: number; jumlahTransaksi: number | null; dasar: string; bagian: { companyId: string; nama: string; nominal: number; persen: number }[]; selisih: number };

/** Hitung pembagian tanpa menyimpan apa pun: dari satu kategori pada satu bulan, atau dari nominal contoh. */
export async function pratinjauAturan(b: IsianAturan & { bulan?: unknown; arah?: unknown; kategori?: unknown; nominal?: unknown }): Promise<Pratinjau | { error: string }> {
  const r = await periksa({ ...b, nama: teks(b.nama) || "pratinjau" });
  if ("error" in r) return r;
  const bulan = teks(b.bulan);
  if (!BULAN_PENCATATAN.includes(bulan)) return { error: "Pilih bulan pratinjau." };
  let total = parseAngka(teks(b.nominal)), jumlahTransaksi: number | null = null;
  const kategori = teks(b.kategori);
  if (kategori) {
    const { mulai, berikut } = rentang(bulan);
    const t = await prisma.transaksi.findMany({ where: { arah: b.arah === "MASUK" ? "MASUK" : "KELUAR", kategori, tanggal: { gte: mulai, lt: berikut } }, select: { nominal: true } });
    total = Math.round(t.reduce((x, y) => x + Number(y.nominal), 0) * 100) / 100;
    jumlahTransaksi = t.length;
  }
  if (!Number.isFinite(total) || total < 0) return { error: "Isi nominal contoh, atau pilih kategori." };
  const aturan: Aturan = { id: "", nama: r.data.nama, dasar: r.data.dasar, mulai: "", aktif: true, lini: r.data.porsi.map((x) => x.companyId), persen: new Map(r.data.porsi.map((x) => [x.companyId, x.persen])) };
  const pendapatan = r.data.dasar === "PENDAPATAN" ? await pendapatanBulan(prisma, bulan) : new Map<string, number>();
  const nama = new Map((await liniAktif()).map((c) => [c.id, c.nama]));
  const bagian = bagiAturan(aturan, total, pendapatan).map(([companyId, nominal]) => ({ companyId, nama: nama.get(companyId) ?? companyId, nominal, persen: total ? Math.round((nominal / total) * 10000) / 100 : 0 }));
  const tanpaPendapatan = r.data.dasar === "PENDAPATAN" && aturan.lini.every((l) => !pendapatan.get(l));
  return {
    bulan, total, jumlahTransaksi, bagian, selisih: Math.round((total - bagian.reduce((t, x) => t + x.nominal, 0)) * 100) / 100,
    dasar: r.data.dasar === "PERSEN" ? "persen tetap" : tanpaPendapatan ? "porsi pendapatan (bulan ini belum ada pendapatan: dibagi rata)" : "porsi pendapatan bulan itu",
  };
}

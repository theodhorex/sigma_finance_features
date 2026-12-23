// Tambah (POST), ubah (PATCH ?id=), hapus (DELETE ?id=) satu barang. Data katalog, tidak dijurnal.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { daftarCompany } from "@/lib/company";
import { parseAngka } from "@/lib/format";

const teks = (v: unknown, maks = 191) => (typeof v === "string" ? v.trim().slice(0, maks) : "");
const tolak = (error: string, status = 400) => NextResponse.json({ error }, { status });
const LABEL = { hargaJual: "Harga jual", hpp: "HPP", stok: "Stok" } as const;

async function simpan(req: NextRequest, id: string | null) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const lama = id ? await prisma.produk.findUnique({ where: { id } }) : null;
  if (id && !lama) return tolak("Barang tidak ditemukan.", 404);
  const companyId = lama?.companyId ?? teks(b.companyId), sku = teks(b.sku), nama = teks(b.nama, 500);
  if (!lama && !(await daftarCompany()).some((c) => c.id === companyId && c.aktif && !c.teknis && c.fiturPersediaan)) return tolak("Lini ini tidak memakai fitur Persediaan.");
  if (!sku || !nama) return tolak("SKU dan nama wajib diisi.");
  const angka: { hargaJual: number | null; hpp: number | null; stok: number | null } = { hargaJual: null, hpp: null, stok: null };
  for (const k of ["hargaJual", "hpp", "stok"] as const) {
    if (!teks(b[k])) continue;
    const v = parseAngka(b[k]);
    if (!Number.isFinite(v) || (k !== "stok" && v < 0)) return tolak(`${LABEL[k]} tidak terbaca sebagai angka.`);
    angka[k] = v;
  }
  const dobel = await prisma.produk.findFirst({ where: { sku, ...(id ? { id: { not: id } } : {}) } });
  if (dobel && (!lama || sku !== lama.sku)) return tolak(`SKU itu sudah dipakai "${dobel.nama.slice(0, 60)}".`, 409);
  const stokBerubah = angka.stok !== (lama?.stok == null ? null : Number(lama.stok));
  const data = { sku, nama, ...angka, varian: teks(b.varian, 500) || null, kategori: teks(b.kategori) || null, pemasok: teks(b.pemasok, 2000) || null, lokasi: teks(b.lokasi) || null, satuan: teks(b.satuan) || "pcs", ...(stokBerubah ? { stokPer: angka.stok === null ? null : new Date() } : {}) };
  if (lama) await prisma.produk.update({ where: { id: lama.id }, data });
  else await prisma.produk.create({ data: { companyId, ...data } });
  return NextResponse.json({ ok: true });
}

export const POST = (req: NextRequest) => simpan(req, null);
export const PATCH = (req: NextRequest) => simpan(req, req.nextUrl.searchParams.get("id") ?? "");

export async function DELETE(req: NextRequest) {
  const a = await prisma.produk.findUnique({ where: { id: req.nextUrl.searchParams.get("id") ?? "" }, include: { _count: { select: { bom: true, dipakaiDi: true, notaBaris: true, penjualan: true } } } });
  if (!a) return tolak("Barang tidak ditemukan.", 404);
  if (Object.values(a._count).some(Boolean)) return tolak("Barang sudah dipakai di nota, penjualan, atau resep; tidak bisa dihapus.", 409);
  await prisma.produk.delete({ where: { id: a.id } });
  return NextResponse.json({ ok: true });
}

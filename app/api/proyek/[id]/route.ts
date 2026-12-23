import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { JENIS_PIUTANG } from "@/lib/piutang-engine";

// Ubah Jenis dan/atau Lini sebuah baris piutang. Tidak menyentuh jurnal (jurnal PT Contoh tetap dari atasNama).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { jenis?: string; companyId?: string };
  const data: { jenis?: (typeof JENIS_PIUTANG)[number]; companyId?: string } = {};
  if (b.jenis !== undefined) {
    const j = JENIS_PIUTANG.find((x) => x === b.jenis);
    if (!j) return NextResponse.json({ error: "Jenis harus Proyek, Penjualan, atau Pengadaan." }, { status: 400 });
    data.jenis = j;
  }
  if (b.companyId !== undefined) {
    const c = await prisma.company.findUnique({ where: { id: b.companyId } });
    if (!c || !c.aktif) return NextResponse.json({ error: "Lini tidak valid." }, { status: 400 });
    data.companyId = c.id;
  }
  if (!Object.keys(data).length) return NextResponse.json({ error: "Tidak ada yang diubah." }, { status: 400 });
  const ada = await prisma.proyek.findUnique({ where: { id } });
  if (!ada) return NextResponse.json({ error: "Baris tidak ditemukan." }, { status: 404 });
  await prisma.proyek.update({ where: { id }, data });
  return NextResponse.json({ ok: true });
}

// Hapus baris piutang yang belum terpakai (mis. salah ketik).
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await prisma.proyek.findUnique({ where: { id }, include: { saldoAwal: true, _count: { select: { transaksi: true, faktur: true, jurnalBaris: true } } } });
  if (!a) return NextResponse.json({ error: "Baris tidak ditemukan." }, { status: 404 });
  if (a.saldoAwal || a._count.transaksi || a._count.faktur || a._count.jurnalBaris) return NextResponse.json({ error: "Sudah dipakai transaksi, faktur, atau jurnal; tidak bisa dihapus." }, { status: 409 });
  await prisma.proyek.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

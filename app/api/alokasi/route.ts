// Daftar (aktif) dan tambah Aturan Alokasi.
import { NextRequest, NextResponse } from "next/server";
import { simpanAturan } from "@/lib/alokasi-data";
import { prisma } from "@/lib/prisma";

export async function GET() {
  return NextResponse.json(await prisma.aturanAlokasi.findMany({ where: { aktif: true }, orderBy: { nama: "asc" }, select: { id: true, nama: true } }));
}

export async function POST(req: NextRequest) {
  const h = await simpanAturan((await req.json().catch(() => ({}))) as Record<string, unknown>, null);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

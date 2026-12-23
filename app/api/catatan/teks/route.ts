// Simpan (PUT) atau kembalikan ke bawaan (DELETE) satu bagian teks Catatan untuk satu bulan.
import { NextRequest, NextResponse } from "next/server";
import { resetTeks, simpanTeks } from "@/lib/catatan-edit";

export async function PUT(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { bulan?: unknown; kunci?: unknown; teks?: unknown; company?: unknown };
  const h = await simpanTeks(b.bulan, b.kunci, b.teks, b.company);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export async function DELETE(req: NextRequest) {
  const u = req.nextUrl.searchParams;
  const h = await resetTeks(u.get("bulan"), u.get("kunci"), u.get("company"));
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

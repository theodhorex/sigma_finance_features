// Tambah catatan buatan sendiri untuk satu bulan.
import { NextRequest, NextResponse } from "next/server";
import { tambahCatatan } from "@/lib/catatan-edit";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { bulan?: unknown; judul?: unknown; teks?: unknown; company?: unknown };
  const h = await tambahCatatan(b.bulan, b.judul, b.teks, b.company);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

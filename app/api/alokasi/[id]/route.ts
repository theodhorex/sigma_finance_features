// Ubah / hapus Aturan Alokasi.
import { NextRequest, NextResponse } from "next/server";
import { hapusAturan, simpanAturan } from "@/lib/alokasi-data";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const h = await simpanAturan((await req.json().catch(() => ({}))) as Record<string, unknown>, (await params).id);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const h = await hapusAturan((await params).id);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

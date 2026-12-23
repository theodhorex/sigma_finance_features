// Ubah (PATCH) atau hapus (DELETE) catatan buatan sendiri.
import { NextRequest, NextResponse } from "next/server";
import { hapusCatatan, ubahCatatan } from "@/lib/catatan-edit";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { judul?: unknown; teks?: unknown };
  const h = await ubahCatatan(id, b.judul, b.teks);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const h = await hapusCatatan(id);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

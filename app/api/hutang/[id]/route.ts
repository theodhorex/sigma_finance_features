// Ubah (PATCH) atau hapus (DELETE) catatan hutang manual.
import { NextRequest, NextResponse } from "next/server";
import { hapusHutang, ubahHutang } from "@/lib/hutang-data";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await ubahHutang(id, b);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const h = await hapusHutang(id);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

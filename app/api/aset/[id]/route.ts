// Ubah (PATCH) atau hapus (DELETE) satu aset.
import { NextRequest, NextResponse } from "next/server";
import { hapusAset, ubahAset } from "@/lib/aset";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await ubahAset(id, b);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const h = await hapusAset(id);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

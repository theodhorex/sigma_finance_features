// Ubah nama/jenis atau hapus satu kolom bank/kas.
import { NextRequest, NextResponse } from "next/server";
import { hapusBank, ubahBank } from "@/lib/kasbank";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { nama?: unknown };
  const h = await ubahBank(id, b.nama);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const h = await hapusBank(id);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

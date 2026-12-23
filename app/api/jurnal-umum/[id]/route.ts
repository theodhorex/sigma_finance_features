// Ubah (PATCH) atau hapus (DELETE) entri Jurnal Umum manual.
import { NextRequest, NextResponse } from "next/server";
import { hapusJurnalUmum, ubahJurnalUmum } from "@/lib/jurnal-umum";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await ubahJurnalUmum(id, b);
  return h.ok ? NextResponse.json({ ok: true, peringatan: "peringatan" in h ? h.peringatan : undefined }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const h = await hapusJurnalUmum(id);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

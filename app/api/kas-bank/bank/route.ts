// Tambah kolom bank/kas baru.
import { NextRequest, NextResponse } from "next/server";
import { tambahBank } from "@/lib/kasbank";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { nama?: unknown };
  const h = await tambahBank(b.nama);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

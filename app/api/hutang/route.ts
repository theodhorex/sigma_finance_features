// Tambah catatan hutang manual.
import { NextRequest, NextResponse } from "next/server";
import { tambahHutang } from "@/lib/hutang-data";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await tambahHutang(b);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

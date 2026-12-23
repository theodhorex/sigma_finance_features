// Tambah aset awal (manual).
import { NextRequest, NextResponse } from "next/server";
import { tambahAset } from "@/lib/aset";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await tambahAset(b);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

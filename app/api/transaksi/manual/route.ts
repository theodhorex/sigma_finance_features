// Ketik satu transaksi (POST) atau hapus transaksi ketikan manual (DELETE ?id=).
import { NextRequest, NextResponse } from "next/server";
import { hapusManual, tambahManual } from "@/lib/impor-simpan";

const balas = (h: Awaited<ReturnType<typeof tambahManual>>) => (h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status }));

export async function POST(req: NextRequest) {
  return balas(await tambahManual((await req.json().catch(() => ({}))) as Record<string, unknown>));
}
export async function DELETE(req: NextRequest) {
  return balas(await hapusManual(new URL(req.url).searchParams.get("id") ?? ""));
}

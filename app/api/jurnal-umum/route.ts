// Tambah entri Jurnal Umum manual (perluasan Koreksi). Jurnalnya dibuat saat Sinkron.
import { NextRequest, NextResponse } from "next/server";
import { tambahJurnalUmum } from "@/lib/jurnal-umum";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await tambahJurnalUmum(b);
  return h.ok ? NextResponse.json({ ok: true, peringatan: "peringatan" in h ? h.peringatan : undefined }) : NextResponse.json({ error: h.error }, { status: h.status });
}

// Simpan saldo akhir bulan (banyak sel sekaligus) pada tab Kas dan Bank.
import { NextRequest, NextResponse } from "next/server";
import { simpanSaldo } from "@/lib/kasbank";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { isian?: never };
  const h = await simpanSaldo(b.isian as never);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

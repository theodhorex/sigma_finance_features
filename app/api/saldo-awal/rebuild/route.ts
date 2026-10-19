import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  parseCutoff,
  terapkanSaldoAwalAset,
  terapkanSaldoAwalLiabilitas,
} from "@/lib/saldoAwalDb";

/**
 * POST /api/saldo-awal/rebuild  { cutoff?: "YYYY-MM-DD" }
 * Membangun ulang jurnal pembukaan (SALDO_AWAL) aset & liabilitas dari tabel acuan saat ini.
 * Dipakai untuk data yang sudah ada sebelum jurnal saldo awal diberlakukan. Idempoten.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const cutoff = parseCutoff(typeof body?.cutoff === "string" ? body.cutoff : null);
    if (!cutoff) {
      return NextResponse.json({ error: "Format cutoff tidak valid. Gunakan YYYY-MM-DD." }, { status: 400 });
    }
    const result = await prisma.$transaction(async (tx) => ({
      jurnalAset: await terapkanSaldoAwalAset(tx, cutoff),
      jurnalLiabilitas: await terapkanSaldoAwalLiabilitas(tx, cutoff),
    }), { timeout: 30000 });
    return NextResponse.json({ success: true, cutoff, ...result });
  } catch (e) {
    console.error("[SALDO_AWAL_REBUILD_ERROR]", e);
    return NextResponse.json({ error: "Gagal membangun ulang saldo awal." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseCutoff, terapkanSaldoAwalKas } from "@/lib/saldoAwalDb";
import { TAG_SALDO_AWAL_KAS } from "@/lib/saldoAwal";

/** GET — saldo kas awal yang sedang tercatat. */
export async function GET() {
  const row = await prisma.jurnalNeraca.findFirst({
    where: { sumber: "SALDO_AWAL", deskripsi: { startsWith: TAG_SALDO_AWAL_KAS }, kategoriNeraca: "ASET" },
  });
  if (!row) return NextResponse.json({ nominal: 0, cutoff: null });
  const nominal = Number(row.nominal) * (row.posisi === "DEBIT" ? 1 : -1);
  return NextResponse.json({ nominal, cutoff: row.tanggal });
}

/**
 * POST { nominal: number, cutoff?: "YYYY-MM-DD" }
 * Mengganti saldo kas awal: Dr Kas Berjalan / Cr Modal Pemilik. nominal 0 menghapusnya.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const nominal = Number(body?.nominal);
    if (!body || !Number.isFinite(nominal)) {
      return NextResponse.json({ error: "nominal wajib berupa angka." }, { status: 400 });
    }
    const cutoff = parseCutoff(typeof body.cutoff === "string" ? body.cutoff : null);
    if (!cutoff) {
      return NextResponse.json({ error: "Format cutoff tidak valid. Gunakan YYYY-MM-DD." }, { status: 400 });
    }
    await prisma.$transaction((tx) => terapkanSaldoAwalKas(tx, nominal, cutoff));
    return NextResponse.json({ success: true, nominal, cutoff });
  } catch (e) {
    console.error("[SALDO_AWAL_KAS_ERROR]", e);
    return NextResponse.json({ error: "Gagal menyimpan saldo kas awal." }, { status: 500 });
  }
}

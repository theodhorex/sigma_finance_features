import { connection, NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getSaldoKasAwal,
  isValidCutoff,
  SaldoAwalError,
  terapkanSaldoKasAwal,
} from "@/lib/server/saldo-awal";

/**
 * GET /api/saldo-awal/kas
 * Mengambil saldo kas awal yang sedang tercatat: { nominal, cutoff }
 */
export async function GET() {
  await connection(); // dibaca saat permintaan masuk, tidak diprerender saat build
  try {
    const data = await getSaldoKasAwal(prisma);
    return NextResponse.json(data);
  } catch (e) {
    console.error("[GET /api/saldo-awal/kas]", e);
    return NextResponse.json(
      { error: "Gagal mengambil data saldo kas awal." },
      { status: 500 },
    );
  }
}

/**
 * POST /api/saldo-awal/kas
 * Body: { nominal: number, cutoff?: "YYYY-MM-DD" }
 * Mengganti saldo kas awal: Dr Kas Berjalan / Cr Modal Pemilik.
 * Nominal 0 menghapusnya.
 * Berjalan di dalam prisma.$transaction.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Payload harus berupa objek JSON valid." },
        { status: 400 },
      );
    }

    const nominal = Number(body.nominal);
    if (!Number.isFinite(nominal) || nominal < 0) {
      return NextResponse.json(
        { error: "Nominal wajib berupa angka terhingga dan >= 0." },
        { status: 400 },
      );
    }

    const rawCutoff = typeof body.cutoff === "string" ? body.cutoff.trim() : null;

    if (nominal > 0) {
      if (!rawCutoff || !isValidCutoff(rawCutoff)) {
        return NextResponse.json(
          { error: "Format cutoff tidak valid. Gunakan YYYY-MM-DD yang valid." },
          { status: 400 },
        );
      }
    } else {
      // nominal === 0
      if (rawCutoff && !isValidCutoff(rawCutoff)) {
        return NextResponse.json(
          { error: "Format cutoff tidak valid. Gunakan YYYY-MM-DD yang valid." },
          { status: 400 },
        );
      }
    }

    const result = await prisma.$transaction((tx) =>
      terapkanSaldoKasAwal(tx, nominal, rawCutoff),
    );

    return NextResponse.json({
      success: true,
      nominal: result.nominal,
      cutoff: result.cutoff,
    });
  } catch (e) {
    if (e instanceof SaldoAwalError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[POST /api/saldo-awal/kas]", e);
    return NextResponse.json(
      { error: "Gagal menyimpan saldo kas awal." },
      { status: 500 },
    );
  }
}

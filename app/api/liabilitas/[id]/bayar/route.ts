import { NextResponse, type NextRequest } from "next/server";
import { bayarLiabilitas, LiabilitasError } from "@/lib/server/liabilitas";

// POST /api/liabilitas/[id]/bayar
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "ID liabilitas wajib diisi." }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format request body tidak valid." }, { status: 400 });
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body harus berupa JSON objek." }, { status: 400 });
    }

    const payload = body as Record<string, unknown>;
    const bayarNominal = Number(payload.bayarNominal);
    const tanggalBayar = typeof payload.tanggalBayar === "string" ? payload.tanggalBayar : undefined;
    const catatan = typeof payload.catatan === "string" ? payload.catatan : undefined;

    const result = await bayarLiabilitas(id, {
      bayarNominal,
      tanggalBayar,
      catatan,
    });

    return NextResponse.json({
      message: "Pembayaran hutang berhasil dicatat.",
      data: result,
    });
  } catch (e) {
    if (e instanceof LiabilitasError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[POST /api/liabilitas/[id]/bayar]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { AsetError, postPenyusutanBulanan } from "@/lib/server/aset";

// POST /api/depresiasi/post { year: number, month: number }
export async function POST(request: NextRequest) {
  try {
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
    const year = Number(payload.year);
    const month = Number(payload.month);

    if (!Number.isInteger(year) || !Number.isInteger(month)) {
      return NextResponse.json({ error: "year dan month wajib diisi berupa bilangan bulat." }, { status: 400 });
    }

    const result = await postPenyusutanBulanan(year, month);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof AsetError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[POST /api/depresiasi/post]", e);
    return NextResponse.json({ error: "Gagal memposting penyusutan." }, { status: 500 });
  }
}

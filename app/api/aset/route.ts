import { NextResponse, type NextRequest } from "next/server";
import { AsetError, getAsetList, updateAset } from "@/lib/server/aset";
import { parseUpdateAsetBody } from "@/lib/server/aset-input";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/aset?year=...&status=...&q=...&page=1&limit=25&suggest=1
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const year = parseOptionalInt(sp.get("year"));
    const status = sp.get("status") ?? undefined;
    const q = sp.get("q") ?? undefined;
    const page = parseOptionalInt(sp.get("page"));
    const limit = parseOptionalInt(sp.get("limit"));
    const suggest = sp.get("suggest") ?? undefined;

    const result = await getAsetList({
      year,
      status,
      q,
      page,
      limit,
      suggest,
    });

    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof AsetError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[GET /api/aset]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

// PATCH /api/aset (opsional untuk caller yang mengirimkan { id, ... } di body)
export async function PATCH(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format request body tidak valid." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Request body harus berupa JSON objek." }, { status: 400 });
    }

    const payload = body as Record<string, unknown> & { id?: string };
    const id = payload.id;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "ID aset wajib diisi." }, { status: 400 });
    }

    const input = parseUpdateAsetBody(payload);

    const updated = await updateAset(id, input);

    return NextResponse.json({
      success: true,
      message: "Data aset berhasil diperbarui",
      data: updated,
    });
  } catch (e) {
    if (e instanceof AsetError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[PATCH /api/aset]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { AsetError, getAsetById, updateAset } from "@/lib/server/aset";
import { parseUpdateAsetBody } from "@/lib/server/aset-input";

// GET /api/aset/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "ID aset wajib diisi." }, { status: 400 });
    }

    const data = await getAsetById(id);
    return NextResponse.json({
      success: true,
      data,
    });
  } catch (e) {
    if (e instanceof AsetError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[GET /api/aset/[id]]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

// PATCH /api/aset/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "ID aset wajib diisi." }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format request body tidak valid." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Request body harus berupa JSON objek." }, { status: 400 });
    }

    const payload = body as Record<string, unknown>;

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
    console.error("[PATCH /api/aset/[id]]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

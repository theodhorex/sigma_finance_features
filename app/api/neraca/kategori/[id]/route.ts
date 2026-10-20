import { NextResponse, type NextRequest } from "next/server";
import {
  deleteKategori,
  getKategoriById,
  NeracaError,
  updateKategori,
} from "@/lib/server/neraca";
import type { UpdateKategoriInput } from "@/lib/types/neraca";

// GET /api/neraca/kategori/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const data = await getKategoriById(id);
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NeracaError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[GET /api/neraca/kategori/[id]]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

// PATCH /api/neraca/kategori/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format request body tidak valid." }, { status: 400 });
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body harus berupa JSON objek." }, { status: 400 });
    }

    const payload = body as Partial<UpdateKategoriInput>;
    const updated = await updateKategori(id, {
      nama: payload.nama,
      urutan: payload.urutan,
      isActive: payload.isActive,
    });

    return NextResponse.json(updated);
  } catch (e) {
    if (e instanceof NeracaError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[PATCH /api/neraca/kategori/[id]]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

// DELETE /api/neraca/kategori/[id]
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await deleteKategori(id);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof NeracaError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[DELETE /api/neraca/kategori/[id]]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

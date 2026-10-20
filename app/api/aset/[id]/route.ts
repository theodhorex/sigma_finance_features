import { NextResponse, type NextRequest } from "next/server";
import { AsetError, getAsetById, updateAset } from "@/lib/server/aset";
import type { UpdateAsetInput } from "@/lib/types/aset";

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

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body harus berupa JSON objek." }, { status: 400 });
    }

    const payload = body as Record<string, unknown>;

    const input: UpdateAsetInput = {
      namaAset: typeof payload.namaAset === "string" ? payload.namaAset : undefined,
      kode: payload.kode !== undefined ? (payload.kode === null ? null : String(payload.kode)) : undefined,
      noSeri: payload.noSeri !== undefined ? (payload.noSeri === null ? null : String(payload.noSeri)) : undefined,
      spesifikasi: payload.spesifikasi !== undefined ? (payload.spesifikasi === null ? null : String(payload.spesifikasi)) : undefined,
      lokasi: payload.lokasi !== undefined ? (payload.lokasi === null ? null : String(payload.lokasi)) : undefined,
      supplier: payload.supplier !== undefined ? (payload.supplier === null ? null : String(payload.supplier)) : undefined,
      hargaBeli: payload.hargaBeli !== undefined && payload.hargaBeli !== null ? Number(payload.hargaBeli) : undefined,
      tahunPembelian: payload.tahunPembelian !== undefined ? (payload.tahunPembelian === null ? null : String(payload.tahunPembelian)) : undefined,
      umurEkonomisThn: payload.umurEkonomisThn !== undefined ? (payload.umurEkonomisThn === null || payload.umurEkonomisThn === "" ? null : Number(payload.umurEkonomisThn)) : undefined,
      nilaiResidu: payload.nilaiResidu !== undefined ? (payload.nilaiResidu === null || payload.nilaiResidu === "" ? null : Number(payload.nilaiResidu)) : undefined,
      keterangan: payload.keterangan !== undefined ? (payload.keterangan === null ? null : String(payload.keterangan)) : undefined,
      imageUrl: payload.imageUrl !== undefined ? (payload.imageUrl === null ? null : String(payload.imageUrl)) : undefined,
      catatanEdit: typeof payload.catatanEdit === "string" ? payload.catatanEdit : undefined,
    };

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

import { NextResponse, type NextRequest } from "next/server";
import { AsetError, getAsetList, updateAset } from "@/lib/server/aset";
import type { UpdateAsetInput } from "@/lib/types/aset";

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

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Request body harus berupa JSON objek." }, { status: 400 });
    }

    const payload = body as Record<string, unknown> & { id?: string };
    const id = payload.id;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "ID aset wajib diisi." }, { status: 400 });
    }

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
    console.error("[PATCH /api/aset]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { createKategori, NeracaError } from "@/lib/server/neraca";
import type { CreateKategoriInput } from "@/lib/types/neraca";

// POST /api/neraca/kategori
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

    const payload = body as Partial<CreateKategoriInput>;
    if (!payload.nama || typeof payload.nama !== "string") {
      return NextResponse.json({ error: "Nama kategori tujuan wajib diisi." }, { status: 400 });
    }
    if (!payload.kategoriNeraca) {
      return NextResponse.json({ error: "kategoriNeraca wajib diisi (ASET, LIABILITAS, atau EKUITAS)." }, { status: 400 });
    }

    const created = await createKategori({
      nama: payload.nama,
      kategoriNeraca: payload.kategoriNeraca,
      saldoNormal: payload.saldoNormal,
      urutan: payload.urutan,
      isActive: payload.isActive,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    if (e instanceof NeracaError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[POST /api/neraca/kategori]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { connection } from "next/server";
import { getUploadDetail } from "@/lib/server/upload-detail";

// GET /api/upload/[id] -> UploadDetail (baris yang tersimpan dari satu unggahan)
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const { id } = await params;
    if (!id || id.length > 64) return NextResponse.json({ error: "ID unggahan tidak valid." }, { status: 400 });
    const detail = await getUploadDetail(id);
    if (!detail) return NextResponse.json({ error: "Unggahan tidak ditemukan." }, { status: 404 });
    return NextResponse.json(detail, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[GET /api/upload/[id]]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

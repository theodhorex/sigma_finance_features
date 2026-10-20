import { NextResponse, type NextRequest } from "next/server";
import { AsetError, getAsetHistory } from "@/lib/server/aset";

// GET /api/aset/[id]/history
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const targetId = id || request.nextUrl.searchParams.get("asetId") || request.nextUrl.searchParams.get("id");
    if (!targetId || typeof targetId !== "string") {
      return NextResponse.json({ error: "ID aset wajib diisi." }, { status: 400 });
    }

    const result = await getAsetHistory(targetId);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof AsetError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[GET /api/aset/[id]/history]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

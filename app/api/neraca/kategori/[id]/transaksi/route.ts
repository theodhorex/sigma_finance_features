import { NextResponse, type NextRequest } from "next/server";
import { getTransaksiKategori, NeracaError } from "@/lib/server/neraca";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/neraca/kategori/[id]/transaksi?month=10&year=2026&page=1&limit=25&q=...
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const sp = request.nextUrl.searchParams;

    const month = parseOptionalInt(sp.get("month"));
    const year = parseOptionalInt(sp.get("year"));
    const startDate = sp.get("startDate") ?? undefined;
    const endDate = sp.get("endDate") ?? undefined;
    const q = sp.get("q") ?? undefined;

    const page = parseOptionalInt(sp.get("page"));
    const limit = parseOptionalInt(sp.get("limit"));

    const data = await getTransaksiKategori(
      id,
      { month, year, startDate, endDate, q },
      { page, limit }
    );

    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NeracaError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[GET /api/neraca/kategori/[id]/transaksi]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

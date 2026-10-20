import { NextResponse, type NextRequest } from "next/server";
import { AsetError, getKasBerjalan } from "@/lib/server/aset";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/aset/kas-berjalan?year=...&month=...&type=...&akun=...&q=...&page=...&limit=...&suggest=1
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const year = parseOptionalInt(sp.get("year"));
    const month = parseOptionalInt(sp.get("month"));
    const rawType = sp.get("type")?.toUpperCase();
    const type =
      rawType === "MASUK" || rawType === "KELUAR" || rawType === "MUTASI" ? rawType : "ALL";
    const akun = sp.get("akun") ?? undefined;
    const q = sp.get("q") ?? undefined;
    const page = parseOptionalInt(sp.get("page"));
    const limit = parseOptionalInt(sp.get("limit"));
    const suggest = sp.get("suggest") ?? undefined;

    const result = await getKasBerjalan({
      year,
      month,
      type,
      akun,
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
    console.error("[GET /api/aset/kas-berjalan]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

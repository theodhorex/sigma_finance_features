import { NextResponse, type NextRequest } from "next/server";
import { getLiabilitasList, suggestLiabilitas } from "@/lib/server/liabilitas";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/liabilitas?mode=OUTSTANDING&month=10&year=2026&page=1&limit=25&q=...&kategori=...&status=...&suggest=1
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const rawMode = sp.get("mode")?.toUpperCase();
    const mode = rawMode === "ORIGINATION" ? "ORIGINATION" : "OUTSTANDING";

    const month = parseOptionalInt(sp.get("month"));
    const year = parseOptionalInt(sp.get("year"));
    const isSuggest = sp.get("suggest") === "1";

    const q = sp.get("q") ?? undefined;
    const kategori = sp.get("kategori") ?? undefined;
    const status = sp.get("status") ?? undefined;

    if (isSuggest) {
      const suggestions = await suggestLiabilitas({
        mode,
        month,
        year,
        q: q ?? "",
        kategori,
        status,
      });
      return NextResponse.json({ suggestions });
    }

    const page = parseOptionalInt(sp.get("page"));
    const limit = parseOptionalInt(sp.get("limit"));

    const result = await getLiabilitasList({
      mode,
      month,
      year,
      page,
      limit,
      q,
      kategori,
      status,
    });

    return NextResponse.json({
      data: result.rows,
      rows: result.rows,
      meta: result.meta,
      options: result.options,
    });
  } catch (e) {
    console.error("[GET /api/liabilitas]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

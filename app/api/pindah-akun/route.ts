import { NextResponse, type NextRequest } from "next/server";
import { getPindahAkunList, suggestPindahAkun } from "@/lib/server/pindah-akun";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/pindah-akun?month=10&year=2026&page=1&limit=25&q=...&dariAkun=...&keAkun=...&suggest=1
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const month = parseOptionalInt(sp.get("month"));
    const year = parseOptionalInt(sp.get("year"));
    const isSuggest = sp.get("suggest") === "1";

    const q = sp.get("q") ?? undefined;
    const dariAkun = sp.get("dariAkun") ?? undefined;
    const keAkun = sp.get("keAkun") ?? undefined;

    if (isSuggest) {
      const suggestions = await suggestPindahAkun({
        month,
        year,
        q: q ?? "",
        dariAkun,
        keAkun,
      });
      return NextResponse.json({ suggestions });
    }

    const page = parseOptionalInt(sp.get("page"));
    const limit = parseOptionalInt(sp.get("limit"));

    const result = await getPindahAkunList({
      month,
      year,
      page,
      limit,
      q,
      dariAkun,
      keAkun,
    });

    return NextResponse.json({
      data: result.rows,
      rows: result.rows,
      meta: result.meta,
      options: result.options,
    });
  } catch (e) {
    console.error("[GET /api/pindah-akun]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

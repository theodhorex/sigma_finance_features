import { NextResponse, type NextRequest } from "next/server";
import { eksporAsetCsv } from "@/lib/server/aset";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/aset/export?year=...&status=...&q=...
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const year = parseOptionalInt(sp.get("year"));
    const status = sp.get("status") ?? undefined;
    const q = sp.get("q") ?? undefined;

    const { filename, body } = await eksporAsetCsv({
      year,
      status,
      q,
    });

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    console.error("[GET /api/aset/export]", e);
    return NextResponse.json({ error: "Gagal mengekspor data aset." }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { eksporLiabilitasCsv } from "@/lib/server/liabilitas";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/liabilitas/export?mode=OUTSTANDING&month=10&year=2026&kategori=...&status=...&q=...
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const rawMode = sp.get("mode")?.toUpperCase();
    const mode = rawMode === "ORIGINATION" ? "ORIGINATION" : "OUTSTANDING";

    const month = parseOptionalInt(sp.get("month"));
    const year = parseOptionalInt(sp.get("year"));
    const kategori = sp.get("kategori") ?? undefined;
    const status = sp.get("status") ?? undefined;
    const q = sp.get("q") ?? undefined;

    const { filename, body } = await eksporLiabilitasCsv({
      mode,
      month,
      year,
      kategori,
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
    console.error("[GET /api/liabilitas/export]", e);
    return NextResponse.json({ error: "Gagal mengekspor data liabilitas." }, { status: 500 });
  }
}

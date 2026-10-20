import { NextResponse, type NextRequest } from "next/server";
import { eksporCsv } from "@/lib/server/export";
import { ParamError, entityParam, enumParam, intParam } from "@/lib/server/params";

// GET /api/reports/export?type=laba-rugi|neraca&format=csv&month=10&year=2026&entity=all  -> file CSV
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const type = enumParam(sp.get("type"), "type", ["laba-rugi", "neraca"] as const);
    enumParam(sp.get("format"), "format", ["csv"] as const, "csv");
    const now = new Date();
    const month = intParam(sp.get("month"), "month", 1, 12, now.getMonth() + 1);
    const year = intParam(sp.get("year"), "year", 2000, 2100, now.getFullYear());
    const entity = entityParam(sp.get("entity"));
    const { filename, body } = await eksporCsv(type, year, month, entity);
    return new NextResponse(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ParamError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[GET /api/reports/export]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

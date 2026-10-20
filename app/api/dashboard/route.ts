import { NextResponse, type NextRequest } from "next/server";
import { getDashboard } from "@/lib/server/dashboard";
import { ParamError, entityParam, intParam } from "@/lib/server/params";

// GET /api/dashboard?month=10&year=2026&entity=all
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const now = new Date();
    const month = intParam(sp.get("month"), "month", 1, 12, now.getMonth() + 1);
    const year = intParam(sp.get("year"), "year", 2000, 2100, now.getFullYear());
    const entity = entityParam(sp.get("entity"));
    return NextResponse.json(await getDashboard(month, year, entity));
  } catch (e) {
    if (e instanceof ParamError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[GET /api/dashboard]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { getChart } from "@/lib/server/dashboard";
import { ParamError, entityParam, enumParam, intParam } from "@/lib/server/params";
import { etagMatches, makeEtag } from "@/lib/chart-etag";

// Data per-pengguna & berubah: jangan masuk cache bersama. "private, no-cache" = browser boleh
// menyimpan tetapi wajib revalidasi (If-None-Match -> 304) sebelum memakainya.
const CACHE_CONTROL = "private, no-cache";

// GET /api/dashboard/chart?mode=monthly|yearly&year=2026&month=10&entity=all
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const mode = enumParam(sp.get("mode"), "mode", ["monthly", "yearly"] as const);
    const year = intParam(sp.get("year"), "year", 2000, 2100);
    const month = intParam(sp.get("month"), "month", 1, 12, mode === "yearly" ? 1 : undefined);
    const entity = entityParam(sp.get("entity"));
    const body = JSON.stringify(await getChart(mode, year, month, entity));
    const etag = makeEtag(body);
    const headers = { ETag: etag, "Cache-Control": CACHE_CONTROL };
    if (etagMatches(request.headers.get("if-none-match"), etag)) {
      return new NextResponse(null, { status: 304, headers });
    }
    return new NextResponse(body, { headers: { ...headers, "Content-Type": "application/json" } });
  } catch (e) {
    if (e instanceof ParamError) return NextResponse.json({ error: e.message }, { status: 400, headers: { "Cache-Control": "no-store" } });
    console.error("[GET /api/dashboard/chart]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

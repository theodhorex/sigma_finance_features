import { NextResponse, type NextRequest } from "next/server";
import { getPemasukanList, suggestKeterangan } from "@/lib/server/pemasukan";
import { ParamError, intParam } from "@/lib/server/params";

// GET /api/pemasukan?month=10&year=2026&page=1&limit=25&q=...&liniBisnis=...&akunTujuan=...&mataUang=...&suggest=1
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const now = new Date();
    const month = intParam(sp.get("month"), "month", 1, 12, now.getMonth() + 1);
    const year = intParam(sp.get("year"), "year", 2000, 2100, now.getFullYear());
    const isSuggest = sp.get("suggest") === "1";

    const q = sp.get("q") ?? undefined;
    const liniBisnis = sp.get("liniBisnis") ?? undefined;
    const akunTujuan = sp.get("akunTujuan") ?? undefined;
    const mataUang = sp.get("mataUang") ?? undefined;

    if (isSuggest) {
      const suggestions = await suggestKeterangan({
        month,
        year,
        q: q ?? "",
        liniBisnis,
        akunTujuan,
        mataUang,
      });
      return NextResponse.json({ suggestions });
    }

    const page = intParam(sp.get("page"), "page", 1, 100_000, 1);
    const limit = intParam(sp.get("limit"), "limit", 1, 100, 25);

    const result = await getPemasukanList({
      month,
      year,
      page,
      limit,
      q,
      liniBisnis,
      akunTujuan,
      mataUang,
    });

    return NextResponse.json({
      data: result.rows,
      rows: result.rows,
      meta: result.meta,
      options: result.options,
    });
  } catch (e) {
    if (e instanceof ParamError) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error("[GET /api/pemasukan]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

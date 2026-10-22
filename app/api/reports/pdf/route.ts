import { NextResponse, type NextRequest } from "next/server";
import { connection } from "next/server";
import { buildLaporanPdf, parseLaporanPdfParams } from "@/lib/server/laporan-pdf";
import { ParamError } from "@/lib/server/params";

// GET /api/reports/pdf?mode=bulan|tahun&month=1-12&year=YYYY -> LaporanPdfData JSON
export async function GET(request: NextRequest) {
  await connection();
  const sp = request.nextUrl.searchParams;
  try {
    const { mode, month, year } = parseLaporanPdfParams({
      month: sp.get("month"),
      year: sp.get("year"),
      mode: sp.get("mode"),
    });

    const data = await buildLaporanPdf(year, mode === "tahun" ? null : month);

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ParamError) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error("[GET /api/reports/pdf]", e);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { eksporPindahAkunCsv } from "@/lib/server/pindah-akun";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/pindah-akun/export?month=10&year=2026&dariAkun=...&keAkun=...
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const month = parseOptionalInt(sp.get("month"));
    const year = parseOptionalInt(sp.get("year"));
    const dariAkun = sp.get("dariAkun") ?? undefined;
    const keAkun = sp.get("keAkun") ?? undefined;

    const { filename, body } = await eksporPindahAkunCsv({
      month,
      year,
      dariAkun,
      keAkun,
    });

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    console.error("[GET /api/pindah-akun/export]", e);
    return NextResponse.json({ error: "Gagal mengekspor data pindah akun." }, { status: 500 });
  }
}

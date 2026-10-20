import { NextResponse, type NextRequest } from "next/server";
import { getNeracaPilar, NeracaError, parsePilar } from "@/lib/server/neraca";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/neraca/[pilar]?month=10&year=2026&includeInactive=false
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pilar: string }> }
) {
  try {
    const { pilar } = await params;
    const pilarEnum = parsePilar(pilar);
    if (!pilarEnum) {
      return NextResponse.json(
        { error: `Pilar "${pilar}" tidak valid. Pilar yang diizinkan: aset, liabilitas, ekuitas.` },
        { status: 404 }
      );
    }

    const sp = request.nextUrl.searchParams;
    const month = parseOptionalInt(sp.get("month"));
    const year = parseOptionalInt(sp.get("year"));
    const includeInactive = sp.get("includeInactive") === "true";

    const data = await getNeracaPilar(pilarEnum, { month, year, includeInactive });
    return NextResponse.json(data);
  } catch (e) {
    if (e instanceof NeracaError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[GET /api/neraca/[pilar]]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

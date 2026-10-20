import { NextResponse, type NextRequest } from "next/server";
import { getPengeluaranList, suggestNamaPengeluaran } from "@/lib/server/pengeluaran";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw === "") return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.floor(num) : undefined;
}

// GET /api/pengeluaran?month=10&year=2026&page=1&limit=25&q=...&kategori=...&sumberAkun=...&mataUang=...&suggest=1
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const month = parseOptionalInt(sp.get("month"));
    const year = parseOptionalInt(sp.get("year"));
    const isSuggest = sp.get("suggest") === "1";

    const q = sp.get("q") ?? undefined;
    const kategori = sp.get("kategori") ?? undefined;
    const sumberAkun = sp.get("sumberAkun") ?? undefined;
    const mataUang = sp.get("mataUang") ?? undefined;

    if (isSuggest) {
      const suggestions = await suggestNamaPengeluaran({
        month,
        year,
        q: q ?? "",
        kategori,
        sumberAkun,
        mataUang,
      });
      return NextResponse.json({ suggestions });
    }

    const page = parseOptionalInt(sp.get("page"));
    const limit = parseOptionalInt(sp.get("limit"));

    const result = await getPengeluaranList({
      month,
      year,
      page,
      limit,
      q,
      kategori,
      sumberAkun,
      mataUang,
    });

    return NextResponse.json({
      data: result.rows,
      rows: result.rows,
      meta: result.meta,
      options: result.options,
    });
  } catch (e) {
    console.error("[GET /api/pengeluaran]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { buildLaporan } from "@/lib/laporan";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));
  const entitas = (searchParams.get("entitas") ?? "SEMUA").toUpperCase();

  // F-09: Validasi range month (0-11)
  if (month < 0 || month > 11) {
    return NextResponse.json(
      { error: "Parameter month harus antara 0 (Januari) dan 11 (Desember)." },
      { status: 400 }
    );
  }

  return NextResponse.json(await buildLaporan(year, month, entitas));
}

// Pratinjau pembagian sebuah aturan (belum disimpan) pada satu bulan.
import { NextRequest, NextResponse } from "next/server";
import { pratinjauAturan } from "@/lib/alokasi-data";

export async function POST(req: NextRequest) {
  const r = await pratinjauAturan((await req.json().catch(() => ({}))) as Record<string, unknown>);
  return "error" in r ? NextResponse.json(r, { status: 400 }) : NextResponse.json(r);
}

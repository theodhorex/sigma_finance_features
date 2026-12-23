// Hitung ulang satu bulan untuk semua lini. Lini yang bulannya sudah dikunci dilewati (jurnalnya beku).
import { NextRequest, NextResponse } from "next/server";
import { bangunUlang, SemuaTerkunci } from "@/lib/mesin";
import { bulanValid } from "@/lib/periode";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { bulan?: string };
  const bulan = bulanValid(body.bulan);
  if (!bulan) return NextResponse.json({ error: "Bulan tidak valid (format yyyy-mm)." }, { status: 400 });
  try {
    return NextResponse.json(await bangunUlang(bulan));
  } catch (error) {
    if (error instanceof SemuaTerkunci) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error(error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menghitung ulang." }, { status: 500 });
  }
}

// Kunci / buka kunci satu bulan untuk satu lini. Tanpa `company` = lini utama.
import { NextRequest, NextResponse } from "next/server";
import { kunciBulan, bukaKunciBulan } from "@/lib/mesin";
import { idUtama } from "@/lib/company";
import { bulanValid } from "@/lib/periode";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { bulan?: string; aksi?: string; company?: string };
  const bulan = bulanValid(body.bulan);
  if (!bulan) return NextResponse.json({ error: "Bulan tidak valid (format yyyy-mm)." }, { status: 400 });
  if (body.aksi !== "kunci" && body.aksi !== "buka") return NextResponse.json({ error: "aksi harus 'kunci' atau 'buka'." }, { status: 400 });
  try {
    const company = body.company || (await idUtama());
    if (body.aksi === "kunci") await kunciBulan(company, bulan); else await bukaKunciBulan(company, bulan);
    return NextResponse.json({ ok: true, bulan, company, status: body.aksi === "kunci" ? "TERKUNCI" : "TERBUKA" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mengubah status periode." }, { status: 409 });
  }
}

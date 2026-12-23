// Pemasangan awal (khusus admin).
import { NextRequest, NextResponse } from "next/server";
import { penggunaSaatIni } from "@/lib/auth";
import { pasang } from "@/lib/pasang";

export async function POST(req: NextRequest) {
  if ((await penggunaSaatIni())?.peran !== "ADMIN") return NextResponse.json({ error: "Hanya admin yang boleh melakukan ini." }, { status: 403 });
  try {
    const h = await pasang((await req.json().catch(() => ({}))) as Record<string, unknown>);
    return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Pemasangan gagal. Lihat catatan server." }, { status: 500 });
  }
}

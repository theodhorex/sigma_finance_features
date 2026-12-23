// Report Archive: unduh (GET) dan hapus (DELETE) satu dokumen hasil generate.
import { NextRequest, NextResponse } from "next/server";
import { bacaArsip, hapusArsip } from "@/lib/generate";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = await bacaArsip(id);
  if (!b) return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  return new NextResponse(new Uint8Array(b.isi), { headers: {
    "Content-Type": b.tipe,
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(b.nama)}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  } });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  return (await hapusArsip(id)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
}

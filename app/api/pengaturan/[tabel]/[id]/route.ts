// Ubah (PATCH) atau hapus (DELETE) satu baris pengaturan.
import { NextRequest, NextResponse } from "next/server";
import { adalahTabel, hapus, ubah } from "@/lib/pengaturan";

type Ctx = { params: Promise<{ tabel: string; id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { tabel, id } = await params;
  if (!adalahTabel(tabel)) return NextResponse.json({ error: "Tabel pengaturan tidak dikenal." }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await ubah(tabel, decodeURIComponent(id), body);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { tabel, id } = await params;
  if (!adalahTabel(tabel)) return NextResponse.json({ error: "Tabel pengaturan tidak dikenal." }, { status: 404 });
  const h = await hapus(tabel, decodeURIComponent(id));
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

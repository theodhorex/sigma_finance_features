// Tambah satu baris pengaturan.
import { NextRequest, NextResponse } from "next/server";
import { adalahTabel, buat } from "@/lib/pengaturan";

export async function POST(req: NextRequest, { params }: { params: Promise<{ tabel: string }> }) {
  const { tabel } = await params;
  if (!adalahTabel(tabel)) return NextResponse.json({ error: "Tabel pengaturan tidak dikenal." }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await buat(tabel, body);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

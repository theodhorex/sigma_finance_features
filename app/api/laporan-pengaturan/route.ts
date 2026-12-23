// Pengaturan > Laporan Keuangan: baca (GET) dan simpan (PUT) identitas perusahaan dan penandatangan.
import { NextRequest, NextResponse } from "next/server";
import { resolveCompany } from "@/lib/company";
import { ambilPengaturanLaporan, simpanPengaturanLaporan } from "@/lib/pengaturan-laporan";

const resolveIdentitas = async (v: string | null) => (await resolveCompany(v)).id;
const lini = async (req: NextRequest) => resolveIdentitas(req.nextUrl.searchParams.get("company"));

export async function GET(req: NextRequest) {
  return NextResponse.json(await ambilPengaturanLaporan(await lini(req)));
}

export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = await simpanPengaturanLaporan(body, await lini(req));
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

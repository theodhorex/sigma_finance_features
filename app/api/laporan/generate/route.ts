// Generate Report: POST { jenis, format, bulan } -> membuat berkas, mengarsipkannya, mengembalikan id untuk diunduh (/api/arsip/[id]).
import { NextRequest, NextResponse } from "next/server";
import { buatLaporan, type FormatLaporan, type JenisLaporan } from "@/lib/generate";
import { resolveCompany } from "@/lib/company";
import { bulanValid } from "@/lib/periode";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { jenis?: string; format?: string; bulan?: string; company?: string };
  const bulan = b.jenis === "TAHUNAN" ? (/^\d{4}$/.test(b.bulan ?? "") ? b.bulan! : null) : bulanValid(b.bulan);
  if (!bulan) return NextResponse.json({ error: "Pilih periode untuk generate report." }, { status: 400 });
  const h = await buatLaporan(b.jenis as JenisLaporan, b.format as FormatLaporan, bulan, (await resolveCompany(b.company)).id);
  return h.ok ? NextResponse.json({ ok: true, id: h.id, nama: h.nama }) : NextResponse.json({ error: h.error }, { status: h.status });
}

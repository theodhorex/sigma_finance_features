// Unduh cadangan (GET) atau pulihkan dari berkas (POST). Khusus admin.
import { NextRequest, NextResponse } from "next/server";
import { penggunaSaatIni } from "@/lib/auth";
import { buatCadangan, pulihkan } from "@/lib/cadangan";

export const maxDuration = 600;
const bukanAdmin = async () => ((await penggunaSaatIni())?.peran === "ADMIN" ? null : NextResponse.json({ error: "Hanya admin yang boleh melakukan ini." }, { status: 403 }));

export async function GET() {
  const t = await bukanAdmin(); if (t) return t;
  const nama = `cadangan-pembukuan-${new Date().toISOString().slice(0, 10)}.json.gz`;
  return new NextResponse(new Uint8Array(await buatCadangan()), { headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="${nama}"`, "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const t = await bukanAdmin(); if (t) return t;
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Pilih berkas cadangan." }, { status: 400 });
  if (file.size > 90 * 1024 * 1024) return NextResponse.json({ error: "Berkas cadangan lebih dari 90 MB." }, { status: 413 });
  try {
    const h = await pulihkan(Buffer.from(await file.arrayBuffer()));
    return h.ok ? NextResponse.json({ ok: true, pengaman: h.pengaman }) : NextResponse.json({ error: h.error }, { status: h.status });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Pemulihan gagal; data tidak berubah." }, { status: 500 });
  }
}

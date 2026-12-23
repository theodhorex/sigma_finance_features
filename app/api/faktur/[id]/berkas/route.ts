// Dokumen faktur: unggah (POST, multipart "berkas"), lihat/unduh (GET), hapus (DELETE).
import { NextRequest, NextResponse } from "next/server";
import { bacaBerkas, hapusBerkas, simpanBerkas } from "@/lib/faktur-berkas";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const form = await req.formData().catch(() => null);
  const berkas = form?.get("berkas");
  if (!(berkas instanceof File)) return NextResponse.json({ error: "Tidak ada berkas yang dikirim." }, { status: 400 });
  const h = await simpanBerkas(id, berkas);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const b = await bacaBerkas(id);
  if (!b) return NextResponse.json({ error: "Faktur ini belum punya dokumen." }, { status: 404 });
  const unduh = req.nextUrl.searchParams.get("unduh") === "1";
  return new NextResponse(new Uint8Array(b.isi), { headers: {
    "Content-Type": b.tipe,
    "Content-Disposition": `${unduh ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(b.nama)}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  } });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const h = await hapusBerkas(id);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

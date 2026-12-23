// Logo perusahaan per lini: unggah (POST, multipart "berkas"), lihat (GET), hapus (DELETE). Lini: ?company=
import { NextRequest, NextResponse } from "next/server";
import { bacaLogo, hapusLogo, simpanLogo } from "@/lib/pengaturan-laporan";
import { resolveCompany } from "@/lib/company";

const lini = async (req: NextRequest) => (await resolveCompany(req.nextUrl.searchParams.get("company"))).id;
const hasil = (h: Awaited<ReturnType<typeof hapusLogo>>) => (h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status }));

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const berkas = form?.get("berkas");
  if (!(berkas instanceof File)) return NextResponse.json({ error: "Tidak ada berkas yang dikirim." }, { status: 400 });
  return hasil(await simpanLogo(berkas, await lini(req)));
}

export async function GET(req: NextRequest) {
  const l = await bacaLogo(await lini(req));
  if (!l) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(l.isi), { headers: { "Content-Type": l.tipe, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } });
}

export async function DELETE(req: NextRequest) {
  return hasil(await hapusLogo(await lini(req)));
}

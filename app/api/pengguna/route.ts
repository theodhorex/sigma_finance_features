// Kelola pengguna (khusus admin; dijaga proxy.ts dan diperiksa ulang di sini).
import { NextRequest, NextResponse } from "next/server";
import { buatPengguna, penggunaSaatIni, ubahPengguna } from "@/lib/auth";

async function kelola(req: NextRequest, ubah: boolean) {
  if ((await penggunaSaatIni())?.peran !== "ADMIN") return NextResponse.json({ error: "Hanya admin yang boleh melakukan ini." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const h = ubah ? await ubahPengguna(String(b.id ?? ""), b) : await buatPengguna(b);
  return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
}

export const POST = (req: NextRequest) => kelola(req, false);
export const PATCH = (req: NextRequest) => kelola(req, true);

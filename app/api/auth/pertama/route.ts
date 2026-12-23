// Admin pertama: hanya bisa dibuat selagi belum ada pengguna sama sekali.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buatPengguna, buatSesi } from "@/lib/auth";

export async function POST(req: NextRequest) {
  if ((await prisma.pengguna.count()) > 0) return NextResponse.json({ error: "Admin pertama sudah dibuat. Silakan masuk." }, { status: 409 });
  const h = await buatPengguna((await req.json().catch(() => ({}))) as Record<string, unknown>, "ADMIN");
  if (!h.ok) return NextResponse.json({ error: h.error }, { status: h.status });
  await buatSesi(h.id, req.nextUrl.protocol === "https:");
  return NextResponse.json({ ok: true });
}

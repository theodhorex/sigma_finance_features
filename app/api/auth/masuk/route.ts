import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buatSesi, catatGagal, cocokSandi, hapusGagal, hashSandi, tertahan } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { username?: string; sandi?: string };
  const username = String(b.username ?? "").trim().toLowerCase(), sandi = String(b.sandi ?? "").slice(0, 200);
  if (tertahan(username)) return NextResponse.json({ error: "Terlalu banyak percobaan. Tunggu satu menit." }, { status: 429 });
  const p = await prisma.pengguna.findUnique({ where: { username } });
  // Tetap menghitung hash bila pengguna tidak ada, supaya waktunya tidak membedakan.
  const cocok = p ? await cocokSandi(sandi, p.sandiHash) : (await hashSandi(sandi), false);
  if (!p || !p.aktif || !cocok) {
    catatGagal(username);
    return NextResponse.json({ error: "Nama pengguna atau kata sandi salah." }, { status: 401 });
  }
  hapusGagal(username);
  await buatSesi(p.id, req.nextUrl.protocol === "https:");
  return NextResponse.json({ ok: true });
}

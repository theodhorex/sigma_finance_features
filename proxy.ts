// Gerbang semua permintaan: wajib masuk, hak per peran, tolak permintaan lintas situs, dan catat setiap perubahan.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { COOKIE_SESI, TANPA_LOGIN, penggunaDariToken } from "@/lib/auth";
import { boleh } from "@/lib/hak";

const TERBUKA = new Set(["/masuk", "/api/auth/masuk", "/api/auth/pertama"]);

const tolak = (pesan: string, status: number) => NextResponse.json({ error: pesan }, { status });

export async function proxy(req: NextRequest) {
  const jalur = req.nextUrl.pathname;
  const mengubah = !["GET", "HEAD", "OPTIONS"].includes(req.method);

  // Tanpa login, hanya alamat komputer ini yang dilayani (situs luar tidak bisa menumpang lewat nama domainnya).
  if (TANPA_LOGIN && !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.get("host") ?? "")) return tolak("Buka lewat 127.0.0.1 atau localhost.", 403);

  // Perubahan hanya diterima dari halaman aplikasi ini sendiri.
  const asal = req.headers.get("origin");
  if (mengubah && asal) {
    let host = "";
    try { host = new URL(asal).host; } catch { /* asal tidak sah */ }
    if (host !== req.headers.get("host")) return tolak("Permintaan dari situs lain ditolak.", 403);
  }
  if (TERBUKA.has(jalur)) return NextResponse.next();

  const akun = await penggunaDariToken(req.cookies.get(COOKIE_SESI)?.value);
  if (!akun) {
    if (jalur.startsWith("/api/")) return tolak("Silakan masuk terlebih dahulu.", 401);
    return NextResponse.redirect(new URL("/masuk", req.url));
  }
  if (!boleh(akun.peran, req.method, jalur)) return tolak("Hanya admin yang boleh melakukan ini.", 403);
  if (mengubah && !jalur.startsWith("/api/auth/")) {
    await prisma.logPerubahan.create({ data: { username: akun.username, metode: req.method, jalur: jalur.slice(0, 190) } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

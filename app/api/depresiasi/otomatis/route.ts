import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { AsetError, postPenyusutanSampaiBulanIni } from "@/lib/server/aset";

function cocokkanSecret(diterima: string | null, rahasia: string): boolean {
  if (!diterima) return false;
  const bufA = Buffer.from(diterima, "utf8");
  const bufB = Buffer.from(rahasia, "utf8");
  if (bufA.byteLength !== bufB.byteLength) return false;
  return timingSafeEqual(bufA, bufB);
}

// POST /api/depresiasi/otomatis (header: x-cron-secret)
export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim() ?? "";
  if (!cronSecret) {
    return NextResponse.json({ error: "CRON_SECRET belum diatur" }, { status: 503 });
  }

  const headerSecret = request.headers.get("x-cron-secret");
  if (!cocokkanSecret(headerSecret, cronSecret)) {
    return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
  }

  try {
    const result = await postPenyusutanSampaiBulanIni(prisma);
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof AsetError) {
      return NextResponse.json({ error: e.message }, { status: e.statusCode });
    }
    console.error("[POST /api/depresiasi/otomatis]", e);
    return NextResponse.json({ error: "Gagal memposting penyusutan otomatis." }, { status: 500 });
  }
}

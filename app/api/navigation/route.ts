import { NextResponse } from "next/server";
import { getNavigation } from "@/lib/server/dashboard";

// GET /api/navigation
export async function GET() {
  try {
    return NextResponse.json(await getNavigation());
  } catch (e) {
    console.error("[GET /api/navigation]", e);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

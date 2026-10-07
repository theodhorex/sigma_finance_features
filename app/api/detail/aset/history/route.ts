import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const asetId = searchParams.get("asetId") || searchParams.get("id");

    if (!asetId) {
      return NextResponse.json({ error: "Parameter asetId wajib diisi" }, { status: 400 });
    }

    const history = await prisma.asetHistory.findMany({
      where: { asetId },
      orderBy: { createdAt: "desc" },
    });

    const parsedHistory = history.map((h) => {
      let parsedChanges: Record<string, { from: unknown; to: unknown }> = {};
      try {
        parsedChanges = JSON.parse(h.changes);
      } catch {
        parsedChanges = {};
      }

      return {
        id: h.id,
        asetId: h.asetId,
        action: h.action,
        changes: parsedChanges,
        catatan: h.catatan,
        createdAt: h.createdAt.toISOString(),
      };
    });

    return NextResponse.json({
      success: true,
      data: parsedHistory,
    });
  } catch (error) {
    console.error("Error fetching asset history:", error);
    return NextResponse.json(
      { error: "Gagal memuat riwayat aset: " + (error instanceof Error ? error.message : "Internal error") },
      { status: 500 }
    );
  }
}

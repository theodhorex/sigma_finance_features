// Unduh templat transaksi (GET) atau lupakan satu pemetaan kolom (DELETE ?id=).
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { templatTransaksi } from "@/lib/impor-umum";

export async function GET() {
  return new NextResponse(new Uint8Array(templatTransaksi()), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="template-transaksi.xlsx"' },
  });
}

export async function DELETE(req: NextRequest) {
  await prisma.pemetaanKolom.deleteMany({ where: { id: new URL(req.url).searchParams.get("id") ?? "" } });
  return NextResponse.json({ ok: true });
}

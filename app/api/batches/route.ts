import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const batches = await prisma.uploadBatch.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      _count: {
        select: { pemasukan: true, pengeluaran: true, aset: true, pindahAkun: true, liabilitas: true },
      },
    },
  });

  return NextResponse.json(
    batches.map((b) => ({
      id: b.id,
      filename: b.filename,
      type: b.type,
      status: b.status,
      totalRows: b.totalRows,
      createdAt: b.createdAt,
      counts: b._count,
    }))
  );
}

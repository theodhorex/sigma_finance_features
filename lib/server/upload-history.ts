import "server-only";
import { prisma } from "@/lib/prisma";

export interface UploadHistoryItem {
  id: string;
  filename: string;
  type: "PEMASUKAN" | "PENGELUARAN" | "ASET" | "PINDAH_AKUN" | "LIABILITAS";
  status: "PENDING" | "PROCESSED" | "FAILED";
  totalRows: number;
  successRows: number;
  failedRows: number;
  createdAt: string; // ISO
}

/** Riwayat upload terbaru (tanpa cache: harus segar setelah simpan). */
export async function getUploadHistory(limit = 20): Promise<UploadHistoryItem[]> {
  const take = Math.min(100, Math.max(1, Math.trunc(limit) || 20));
  const rows = await prisma.uploadBatch.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take,
    select: { id: true, filename: true, type: true, status: true, totalRows: true, successRows: true, failedRows: true, createdAt: true },
  });
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

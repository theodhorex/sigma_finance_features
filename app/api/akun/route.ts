// Daftar akun aktif (kode + nama) untuk pilihan akun di pop up keputusan transaksi.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const akun = await prisma.akun.findMany({ where: { aktif: true }, orderBy: { kode: "asc" }, select: { kode: true, nama: true } });
  return NextResponse.json(akun);
}

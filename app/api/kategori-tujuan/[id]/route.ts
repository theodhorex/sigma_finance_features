import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handlePatchKategori, handleDeleteKategori } from "../route";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const kategori = await prisma.kategoriTujuan.findUnique({ where: { id } });
  if (!kategori) {
    return NextResponse.json(
      { error: "Kategori Tujuan tidak ditemukan." },
      { status: 404 }
    );
  }
  return NextResponse.json({ ...kategori, aktif: kategori.isActive });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    return handlePatchKategori(id, body);
  } catch (e) {
    console.error("[KATEGORI_TUJUAN_ID_PATCH_ERROR]", e);
    const message = e instanceof Error ? e.message : "Gagal memperbarui kategori tujuan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  return handleDeleteKategori(id);
}

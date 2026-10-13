import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET — list semua rules
export async function GET() {
  const rules = await prisma.categorizationRule.findMany({
    orderBy: [{ type: "asc" }, { priority: "desc" }, { keyword: "asc" }],
  });
  return NextResponse.json(rules);
}

// POST — tambah rule baru
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { keyword, type, targetValue, priority } = body;

    if (!keyword || !type || !targetValue) {
      return NextResponse.json({ error: "keyword, type, dan targetValue wajib diisi." }, { status: 400 });
    }
    if (!["PEMASUKAN", "PENGELUARAN", "ASET", "LIABILITAS"].includes(type)) {
      return NextResponse.json({ error: "type tidak valid. Pilih: PEMASUKAN, PENGELUARAN, ASET, atau LIABILITAS." }, { status: 400 });
    }

    const rule = await prisma.categorizationRule.create({
      data: {
        keyword: keyword.trim(),
        type,
        targetValue: targetValue.trim(),
        priority: parseInt(priority ?? "0") || 0,
        isActive: true,
      },
    });
    return NextResponse.json(rule, { status: 201 });
  } catch (e) {
    console.error("[RULES_CREATE_ERROR]", e);
    const message = e instanceof Error ? e.message : "Gagal membuat rule.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE — hapus rule by id (?id=xxx) atau toggle isActive
export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id wajib diisi." }, { status: 400 });
  await prisma.categorizationRule.delete({ where: { id } });
  return NextResponse.json({ success: true });
}

// PATCH — toggle isActive
export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, isActive } = body;
  if (!id) return NextResponse.json({ error: "id wajib diisi." }, { status: 400 });
  const rule = await prisma.categorizationRule.update({
    where: { id },
    data: { isActive },
  });
  return NextResponse.json(rule);
}

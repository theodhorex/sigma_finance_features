import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createRuleAdmin,
  deleteRuleAdmin,
  listKategoriTujuanOptions,
  listRulesAdmin,
  toggleRuleActiveAdmin,
  updateRuleAdmin,
  validateRuleInput,
} from "@/lib/server/rules-admin";
import type { TipeUploadRule } from "@/lib/types/rules";

// GET /api/rules-kategori?type=...&search=...&scope=...
export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const scope = sp.get("scope");

    if (scope === "kategori") {
      const kategoriOptions = await listKategoriTujuanOptions(prisma);
      return NextResponse.json({ kategoriOptions });
    }

    const type = (sp.get("type") || "ALL") as TipeUploadRule | "ALL";
    const search = sp.get("search") || undefined;

    const [rules, kategoriOptions] = await Promise.all([
      listRulesAdmin(prisma, { type, search }),
      listKategoriTujuanOptions(prisma),
    ]);

    return NextResponse.json({ rules, kategoriOptions });
  } catch (err) {
    console.error("[GET /api/rules-kategori]", err);
    return NextResponse.json(
      { error: "Gagal memuat aturan kategorisasi." },
      { status: 500 },
    );
  }
}

// POST /api/rules-kategori
export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Body request harus berupa JSON valid." },
        { status: 400 },
      );
    }

    const validation = await validateRuleInput(body, prisma);
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error },
        { status: validation.status },
      );
    }

    const newRule = await createRuleAdmin(prisma, validation.data);
    return NextResponse.json(newRule, { status: 201 });
  } catch (err) {
    console.error("[POST /api/rules-kategori]", err);
    return NextResponse.json(
      { error: "Gagal membuat aturan kategorisasi." },
      { status: 500 },
    );
  }
}

// PUT /api/rules-kategori?id=...
export async function PUT(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Body request harus berupa JSON valid." },
        { status: 400 },
      );
    }

    const bodyObj = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
    const sp = request.nextUrl.searchParams;
    const id = (typeof bodyObj.id === "string" ? bodyObj.id.trim() : null) || sp.get("id")?.trim();

    if (!id) {
      return NextResponse.json(
        { error: "ID aturan kategorisasi wajib diisi." },
        { status: 400 },
      );
    }

    const validation = await validateRuleInput(body, prisma);
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error },
        { status: validation.status },
      );
    }

    const updated = await updateRuleAdmin(prisma, id, validation.data);
    if (!updated) {
      return NextResponse.json(
        { error: "Aturan kategorisasi tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (err) {
    console.error("[PUT /api/rules-kategori]", err);
    return NextResponse.json(
      { error: "Gagal memperbarui aturan kategorisasi." },
      { status: 500 },
    );
  }
}

// PATCH /api/rules-kategori (toggle active)
export async function PATCH(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Body request harus berupa JSON valid." },
        { status: 400 },
      );
    }

    const { id, isActive } = (body && typeof body === "object" ? body : {}) as {
      id?: string;
      isActive?: boolean;
    };

    if (!id || typeof id !== "string" || !id.trim()) {
      return NextResponse.json(
        { error: "ID aturan kategorisasi wajib diisi." },
        { status: 400 },
      );
    }

    if (typeof isActive !== "boolean") {
      return NextResponse.json(
        { error: "Field isActive harus berupa boolean." },
        { status: 400 },
      );
    }

    const updated = await toggleRuleActiveAdmin(prisma, id.trim(), isActive);
    if (!updated) {
      return NextResponse.json(
        { error: "Aturan kategorisasi tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (err) {
    console.error("[PATCH /api/rules-kategori]", err);
    return NextResponse.json(
      { error: "Gagal mengubah status aktif aturan." },
      { status: 500 },
    );
  }
}

// DELETE /api/rules-kategori?id=...
export async function DELETE(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    let id = sp.get("id")?.trim();

    if (!id) {
      try {
        const body = (await request.json()) as { id?: string };
        if (body && typeof body.id === "string") id = body.id.trim();
      } catch {
        // Abaikan bila body bukan JSON
      }
    }

    if (!id) {
      return NextResponse.json(
        { error: "ID aturan kategorisasi wajib disertakan." },
        { status: 400 },
      );
    }

    const deleted = await deleteRuleAdmin(prisma, id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Aturan kategorisasi tidak ditemukan." },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error("[DELETE /api/rules-kategori]", err);
    return NextResponse.json(
      { error: "Gagal menghapus aturan kategorisasi." },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { NeracaKategori, PosisiMutasi } from "@prisma/client";

const VALID_NERACA: NeracaKategori[] = ["ASET", "LIABILITAS", "EKUITAS"];
const VALID_POSISI: PosisiMutasi[] = ["DEBIT", "KREDIT"];

function serializeKategori(k: {
  id: string;
  nama: string;
  kategoriNeraca: NeracaKategori;
  saldoNormal: PosisiMutasi;
  urutan: number;
  isActive: boolean;
  isSistem: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...k,
    aktif: k.isActive,
  };
}

// GET /api/kategori-tujuan — daftar semua Kategori Tujuan
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const pilar = searchParams.get("kategoriNeraca")?.toUpperCase();
  const aktifParam = searchParams.get("aktif") ?? searchParams.get("isActive");

  const where: Record<string, unknown> = {};
  if (pilar && VALID_NERACA.includes(pilar as NeracaKategori)) {
    where.kategoriNeraca = pilar;
  }
  if (aktifParam === "true") {
    where.isActive = true;
  } else if (aktifParam === "false") {
    where.isActive = false;
  }

  const list = await prisma.kategoriTujuan.findMany({
    where,
    orderBy: [{ kategoriNeraca: "asc" }, { urutan: "asc" }, { nama: "asc" }],
  });

  return NextResponse.json(list.map(serializeKategori));
}

// POST /api/kategori-tujuan — tambah Kategori Tujuan baru
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { nama, kategoriNeraca, saldoNormal, urutan, aktif, isActive } = body;

    if (!nama || typeof nama !== "string" || !nama.trim()) {
      return NextResponse.json(
        { error: "Nama kategori tujuan wajib diisi." },
        { status: 400 }
      );
    }

    if (!kategoriNeraca || !VALID_NERACA.includes(kategoriNeraca)) {
      return NextResponse.json(
        {
          error:
            "kategoriNeraca tidak valid. Kategori Tujuan dibatasi pada tiga pilar neraca: ASET, LIABILITAS, atau EKUITAS.",
        },
        { status: 400 }
      );
    }

    const effectiveSaldoNormal: PosisiMutasi =
      saldoNormal ?? (kategoriNeraca === "ASET" ? "DEBIT" : "KREDIT");
    if (!VALID_POSISI.includes(effectiveSaldoNormal)) {
      return NextResponse.json(
        { error: "saldoNormal tidak valid. Pilih: DEBIT atau KREDIT." },
        { status: 400 }
      );
    }

    const cleanNama = nama.trim();
    const existingAll = await prisma.kategoriTujuan.findMany({
      select: { nama: true },
    });
    const isDuplicate = existingAll.some(
      (k) => k.nama.toLowerCase() === cleanNama.toLowerCase()
    );
    if (isDuplicate) {
      return NextResponse.json(
        { error: `Kategori Tujuan "${cleanNama}" sudah terdaftar.` },
        { status: 409 }
      );
    }

    const effectiveActive =
      typeof aktif === "boolean"
        ? aktif
        : typeof isActive === "boolean"
        ? isActive
        : true;

    const created = await prisma.kategoriTujuan.create({
      data: {
        nama: cleanNama,
        kategoriNeraca,
        saldoNormal: effectiveSaldoNormal,
        urutan: typeof urutan === "number" ? urutan : parseInt(String(urutan ?? "0"), 10) || 0,
        isActive: effectiveActive,
        isSistem: false,
      },
    });

    return NextResponse.json(serializeKategori(created), { status: 201 });
  } catch (e) {
    console.error("[KATEGORI_TUJUAN_POST_ERROR]", e);
    const message = e instanceof Error ? e.message : "Gagal membuat kategori tujuan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function handlePatchKategori(id: string | null, body: Record<string, unknown>) {
  if (!id) {
    return NextResponse.json(
      { error: "ID kategori tujuan wajib disertakan." },
      { status: 400 }
    );
  }

  // Keputusan PO: Nama kategori TIDAK boleh diubah lewat API; PATCH hanya boleh mengubah aktif dan urutan.
  if (body.nama !== undefined) {
    return NextResponse.json(
      {
        error:
          "Nama kategori tidak boleh diubah lewat API. PATCH hanya diizinkan mengubah status aktif dan urutan.",
      },
      { status: 400 }
    );
  }
  if (
    body.kategoriNeraca !== undefined ||
    body.saldoNormal !== undefined ||
    body.isSistem !== undefined
  ) {
    return NextResponse.json(
      {
        error:
          "Field kategoriNeraca, saldoNormal, dan isSistem tidak boleh diubah lewat API. PATCH hanya diizinkan mengubah aktif dan urutan.",
      },
      { status: 400 }
    );
  }

  const existing = await prisma.kategoriTujuan.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "Kategori Tujuan tidak ditemukan." },
      { status: 404 }
    );
  }

  const nextActive =
    typeof body.aktif === "boolean"
      ? body.aktif
      : typeof body.isActive === "boolean"
      ? body.isActive
      : undefined;

  if (existing.isSistem && nextActive === false) {
    return NextResponse.json(
      {
        error: `Kategori sistem "${existing.nama}" tidak boleh dinonaktifkan.`,
      },
      { status: 400 }
    );
  }

  const updateData: { isActive?: boolean; urutan?: number } = {};
  if (nextActive !== undefined) {
    updateData.isActive = nextActive;
  }
  if (body.urutan !== undefined) {
    const parsedUrutan =
      typeof body.urutan === "number"
        ? body.urutan
        : parseInt(String(body.urutan), 10);
    if (isNaN(parsedUrutan)) {
      return NextResponse.json(
        { error: "Field urutan harus berupa angka bulat." },
        { status: 400 }
      );
    }
    updateData.urutan = parsedUrutan;
  }

  const updated = await prisma.kategoriTujuan.update({
    where: { id },
    data: updateData,
  });

  return NextResponse.json(serializeKategori(updated));
}

export async function handleDeleteKategori(id: string | null) {
  if (!id) {
    return NextResponse.json(
      { error: "ID kategori tujuan wajib disertakan." },
      { status: 400 }
    );
  }

  const existing = await prisma.kategoriTujuan.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "Kategori Tujuan tidak ditemukan." },
      { status: 404 }
    );
  }

  if (existing.isSistem) {
    return NextResponse.json(
      {
        error: `Kategori sistem "${existing.nama}" tidak boleh dihapus atau dinonaktifkan.`,
      },
      { status: 400 }
    );
  }

  const [usedInJurnal, usedInRules] = await Promise.all([
    prisma.jurnalNeraca.count({ where: { kategoriTujuan: existing.nama } }),
    prisma.categorizationRule.count({
      where: {
        OR: [
          { kategoriTujuan: existing.nama },
          { kategoriTujuanTerdampak: existing.nama },
        ],
      },
    }),
  ]);

  if (usedInJurnal > 0 || usedInRules > 0) {
    return NextResponse.json(
      {
        error: `Kategori "${existing.nama}" sudah dipakai pada jurnal (${usedInJurnal}) atau aturan kategorisasi (${usedInRules}) sehingga TIDAK boleh dihapus; hanya boleh dinonaktifkan.`,
      },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      error:
        "Penghapusan fisik (DELETE) Kategori Tujuan tidak diizinkan. Gunakan PATCH untuk menonaktifkan kategori.",
    },
    { status: 405 }
  );
}

// PATCH /api/kategori-tujuan — hanya boleh mengubah aktif dan urutan
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id =
      (typeof body.id === "string" ? body.id : null) ??
      new URL(req.url).searchParams.get("id");
    return handlePatchKategori(id, body);
  } catch (e) {
    console.error("[KATEGORI_TUJUAN_PATCH_ERROR]", e);
    const message = e instanceof Error ? e.message : "Gagal memperbarui kategori tujuan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/kategori-tujuan — tolak penghapusan fisik
export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  return handleDeleteKategori(id);
}

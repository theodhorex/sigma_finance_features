import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { NeracaKategori, LogikaPerhitungan, UploadType } from "@prisma/client";

const VALID_TYPES: UploadType[] = [
  "PEMASUKAN",
  "PENGELUARAN",
  "ASET",
  "LIABILITAS",
  "PINDAH_AKUN",
];
const VALID_NERACA: NeracaKategori[] = ["ASET", "LIABILITAS", "EKUITAS"];
const VALID_LOGIKA: LogikaPerhitungan[] = [
  "TIDAK_BERPENGARUH",
  "MENAMBAH_KATEGORI_LAIN",
  "MENGURANGI_KATEGORI_LAIN",
];

function isReadOnlyLabaBerjalan(nama: string): boolean {
  const normalized = nama.trim().toLowerCase();
  return (
    normalized === "laba (rugi) berjalan" || normalized === "laba berjalan"
  );
}

export async function validateRulePayload(body: Record<string, unknown>) {
  const {
    keyword,
    type,
    targetValue,
    priority,
    kategoriNeraca,
    kategoriTujuan,
    logikaPerhitungan,
    kategoriNeracaTerdampak,
    kategoriTujuanTerdampak,
  } = body;

  // Field 1 & 2 serta targetValue wajib diisi
  if (!keyword || typeof keyword !== "string" || !keyword.trim()) {
    return { error: "keyword wajib diisi.", status: 400 as const };
  }
  if (!type || !VALID_TYPES.includes(type as UploadType)) {
    return {
      error:
        "type tidak valid. Pilih: PEMASUKAN, PENGELUARAN, ASET, LIABILITAS, atau PINDAH_AKUN.",
      status: 400 as const,
    };
  }
  if (!targetValue || typeof targetValue !== "string" || !targetValue.trim()) {
    return { error: "targetValue wajib diisi.", status: 400 as const };
  }

  // Field 3: kategoriNeraca (default ASET)
  const effectiveNeraca = (kategoriNeraca ?? "ASET") as NeracaKategori;
  if (!VALID_NERACA.includes(effectiveNeraca)) {
    return {
      error: "kategoriNeraca tidak valid. Pilih: ASET, LIABILITAS, atau EKUITAS.",
      status: 400 as const,
    };
  }

  // Field 4: kategoriTujuan (default Kas Berjalan)
  const effectiveTujuan =
    typeof kategoriTujuan === "string"
      ? kategoriTujuan.trim()
      : kategoriTujuan === undefined || kategoriTujuan === null
      ? "Kas Berjalan"
      : "";
  if (!effectiveTujuan) {
    return { error: "kategoriTujuan wajib diisi.", status: 400 as const };
  }

  // Keputusan PO 3: Aturan kategorisasi TIDAK boleh memakai "Laba (Rugi) Berjalan"
  if (isReadOnlyLabaBerjalan(effectiveTujuan)) {
    return {
      error:
        'Kategori "Laba (Rugi) Berjalan" bersifat read-only dari perhitungan laba rugi dan tidak boleh dipakai pada aturan kategorisasi.',
      status: 400 as const,
    };
  }

  // Validasi kategoriTujuan terhadap tabel KategoriTujuan
  const katUtama = await prisma.kategoriTujuan.findUnique({
    where: { nama: effectiveTujuan },
  });
  if (!katUtama) {
    return {
      error: `Kategori Tujuan "${effectiveTujuan}" tidak ditemukan di tabel KategoriTujuan.`,
      status: 400 as const,
    };
  }
  if (!katUtama.isActive) {
    return {
      error: `Kategori Tujuan "${effectiveTujuan}" sedang tidak aktif dan tidak dapat digunakan pada aturan kategorisasi.`,
      status: 400 as const,
    };
  }
  if (katUtama.kategoriNeraca !== effectiveNeraca) {
    return {
      error: `Kategori Tujuan "${effectiveTujuan}" berada pada pilar ${katUtama.kategoriNeraca}, tidak cocok dengan kategoriNeraca ${effectiveNeraca}.`,
      status: 400 as const,
    };
  }

  // Field 5: logikaPerhitungan (default TIDAK_BERPENGARUH)
  const effectiveLogika = (logikaPerhitungan ??
    "TIDAK_BERPENGARUH") as LogikaPerhitungan;
  if (!VALID_LOGIKA.includes(effectiveLogika)) {
    return {
      error:
        "logikaPerhitungan tidak valid. Pilih: TIDAK_BERPENGARUH, MENAMBAH_KATEGORI_LAIN, atau MENGURANGI_KATEGORI_LAIN.",
      status: 400 as const,
    };
  }

  // Field 6 & 7: Hanya wajib jika logikaPerhitungan !== TIDAK_BERPENGARUH
  let finalNeracaTerdampak: NeracaKategori | null = null;
  let finalTujuanTerdampak: string | null = null;

  if (effectiveLogika !== "TIDAK_BERPENGARUH") {
    if (
      !kategoriNeracaTerdampak ||
      !VALID_NERACA.includes(kategoriNeracaTerdampak as NeracaKategori)
    ) {
      return {
        error:
          "kategoriNeracaTerdampak wajib diisi dengan ASET, LIABILITAS, atau EKUITAS jika logika perhitungan bukan TIDAK_BERPENGARUH.",
        status: 400 as const,
      };
    }
    if (
      !kategoriTujuanTerdampak ||
      typeof kategoriTujuanTerdampak !== "string" ||
      !kategoriTujuanTerdampak.trim()
    ) {
      return {
        error:
          "kategoriTujuanTerdampak wajib diisi jika logika perhitungan bukan TIDAK_BERPENGARUH.",
        status: 400 as const,
      };
    }

    const trimmedTerdampak = kategoriTujuanTerdampak.trim();

    // Keputusan PO 3: Aturan kategorisasi TIDAK boleh memakai "Laba (Rugi) Berjalan"
    if (isReadOnlyLabaBerjalan(trimmedTerdampak)) {
      return {
        error:
          'Kategori "Laba (Rugi) Berjalan" bersifat read-only dari perhitungan laba rugi dan tidak boleh dipakai sebagai kategoriTujuanTerdampak.',
        status: 400 as const,
      };
    }

    // Validasi anti-sirkularitas
    if (
      effectiveNeraca === kategoriNeracaTerdampak &&
      effectiveTujuan.toLowerCase() === trimmedTerdampak.toLowerCase()
    ) {
      return {
        error:
          "Kategori Tujuan Terdampak tidak boleh sama dengan Kategori Tujuan Utama pada pilar neraca yang sama.",
        status: 400 as const,
      };
    }

    // Validasi kategoriTujuanTerdampak terhadap tabel KategoriTujuan
    const katTerdampak = await prisma.kategoriTujuan.findUnique({
      where: { nama: trimmedTerdampak },
    });
    if (!katTerdampak) {
      return {
        error: `Kategori Tujuan Terdampak "${trimmedTerdampak}" tidak ditemukan di tabel KategoriTujuan.`,
        status: 400 as const,
      };
    }
    if (!katTerdampak.isActive) {
      return {
        error: `Kategori Tujuan Terdampak "${trimmedTerdampak}" sedang tidak aktif dan tidak dapat digunakan pada aturan kategorisasi.`,
        status: 400 as const,
      };
    }
    if (katTerdampak.kategoriNeraca !== kategoriNeracaTerdampak) {
      return {
        error: `Kategori Tujuan Terdampak "${trimmedTerdampak}" berada pada pilar ${katTerdampak.kategoriNeraca}, tidak cocok dengan kategoriNeracaTerdampak ${kategoriNeracaTerdampak}.`,
        status: 400 as const,
      };
    }

    finalNeracaTerdampak = kategoriNeracaTerdampak as NeracaKategori;
    finalTujuanTerdampak = katTerdampak.nama;
  }

  return {
    data: {
      keyword: keyword.trim(),
      type: type as UploadType,
      kategoriNeraca: effectiveNeraca,
      kategoriTujuan: katUtama.nama,
      logikaPerhitungan: effectiveLogika,
      kategoriNeracaTerdampak: finalNeracaTerdampak,
      kategoriTujuanTerdampak: finalTujuanTerdampak,
      targetValue: targetValue.trim(),
      priority: parseInt(String(priority ?? "0"), 10) || 0,
    },
  };
}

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
    const validation = await validateRulePayload(body);
    if ("error" in validation) {
      return NextResponse.json(
        { error: validation.error },
        { status: validation.status }
      );
    }

    const rule = await prisma.categorizationRule.create({
      data: {
        ...validation.data,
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

// PUT — perbarui rule lengkap dengan validasi tabel KategoriTujuan
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id =
      (typeof body.id === "string" ? body.id : null) ??
      new URL(req.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "id rule wajib diisi." },
        { status: 400 }
      );
    }

    const existing = await prisma.categorizationRule.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Aturan kategorisasi tidak ditemukan." },
        { status: 404 }
      );
    }

    const validation = await validateRulePayload(body);
    if ("error" in validation) {
      return NextResponse.json(
        { error: validation.error },
        { status: validation.status }
      );
    }

    const updated = await prisma.categorizationRule.update({
      where: { id },
      data: {
        ...validation.data,
        ...(typeof body.isActive === "boolean" ? { isActive: body.isActive } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (e) {
    console.error("[RULES_PUT_ERROR]", e);
    const message = e instanceof Error ? e.message : "Gagal memperbarui rule.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE — hapus rule by id (?id=xxx)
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

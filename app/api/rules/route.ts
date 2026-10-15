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
      return NextResponse.json({ error: "keyword wajib diisi." }, { status: 400 });
    }
    if (!type || !["PEMASUKAN", "PENGELUARAN", "ASET", "LIABILITAS", "PINDAH_AKUN"].includes(type)) {
      return NextResponse.json(
        { error: "type tidak valid. Pilih: PEMASUKAN, PENGELUARAN, ASET, LIABILITAS, atau PINDAH_AKUN." },
        { status: 400 }
      );
    }
    if (!targetValue || typeof targetValue !== "string" || !targetValue.trim()) {
      return NextResponse.json({ error: "targetValue wajib diisi." }, { status: 400 });
    }

    // Field 3: kategoriNeraca (default ASET)
    const validNeraca = ["ASET", "LIABILITAS", "EKUITAS"];
    const effectiveNeraca = kategoriNeraca ?? "ASET";
    if (!validNeraca.includes(effectiveNeraca)) {
      return NextResponse.json(
        { error: "kategoriNeraca tidak valid. Pilih: ASET, LIABILITAS, atau EKUITAS." },
        { status: 400 }
      );
    }

    // Field 4: kategoriTujuan (default Kas Berjalan)
    const effectiveTujuan = (kategoriTujuan ?? "Kas Berjalan").trim();
    if (!effectiveTujuan) {
      return NextResponse.json({ error: "kategoriTujuan wajib diisi." }, { status: 400 });
    }

    // Field 5: logikaPerhitungan (default TIDAK_BERPENGARUH)
    const validLogika = [
      "TIDAK_BERPENGARUH",
      "MENAMBAH_KATEGORI_LAIN",
      "MENGURANGI_KATEGORI_LAIN",
    ];
    const effectiveLogika = logikaPerhitungan ?? "TIDAK_BERPENGARUH";
    if (!validLogika.includes(effectiveLogika)) {
      return NextResponse.json(
        { error: "logikaPerhitungan tidak valid. Pilih: TIDAK_BERPENGARUH, MENAMBAH_KATEGORI_LAIN, atau MENGURANGI_KATEGORI_LAIN." },
        { status: 400 }
      );
    }

    // Field 6 & 7: Hanya wajib jika logikaPerhitungan !== TIDAK_BERPENGARUH (docs Rencana Fase 1 Bagian 4d)
    let finalNeracaTerdampak: "ASET" | "LIABILITAS" | "EKUITAS" | null = null;
    let finalTujuanTerdampak: string | null = null;

    if (effectiveLogika !== "TIDAK_BERPENGARUH") {
      if (!kategoriNeracaTerdampak || !validNeraca.includes(kategoriNeracaTerdampak)) {
        return NextResponse.json(
          { error: "kategoriNeracaTerdampak wajib diisi dengan ASET, LIABILITAS, atau EKUITAS jika logika perhitungan bukan TIDAK_BERPENGARUH." },
          { status: 400 }
        );
      }
      if (!kategoriTujuanTerdampak || typeof kategoriTujuanTerdampak !== "string" || !kategoriTujuanTerdampak.trim()) {
        return NextResponse.json(
          { error: "kategoriTujuanTerdampak wajib diisi jika logika perhitungan bukan TIDAK_BERPENGARUH." },
          { status: 400 }
        );
      }

      // Validasi anti-sirkularitas (docs Rencana Fase 1 Bagian 4c)
      if (
        effectiveNeraca === kategoriNeracaTerdampak &&
        effectiveTujuan.toLowerCase() === kategoriTujuanTerdampak.trim().toLowerCase()
      ) {
        return NextResponse.json(
          { error: "Kategori Tujuan Terdampak tidak boleh sama dengan Kategori Tujuan Utama pada pilar neraca yang sama." },
          { status: 400 }
        );
      }

      finalNeracaTerdampak = kategoriNeracaTerdampak;
      finalTujuanTerdampak = kategoriTujuanTerdampak.trim();
    }

    const rule = await prisma.categorizationRule.create({
      data: {
        keyword: keyword.trim(),
        type,
        kategoriNeraca: effectiveNeraca,
        kategoriTujuan: effectiveTujuan,
        logikaPerhitungan: effectiveLogika,
        kategoriNeracaTerdampak: finalNeracaTerdampak,
        kategoriTujuanTerdampak: finalTujuanTerdampak,
        targetValue: targetValue.trim(),
        priority: parseInt(String(priority ?? "0"), 10) || 0,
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

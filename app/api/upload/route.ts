import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  parsePemasukan,
  parsePengeluaran,
  parseAset,
  parsePindahAkun,
  parseLiabilitas,
} from "@/lib/parsers";
import { applyRules, fetchActiveRules } from "@/lib/categorize";

export async function POST(req: NextRequest) {
  let batchId: string | null = null;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const type = formData.get("type") as string | null;

    if (!file) {
      return NextResponse.json({ error: "File wajib diunggah." }, { status: 400 });
    }
    if (!["PEMASUKAN", "PENGELUARAN", "ASET", "PINDAH_AKUN", "LIABILITAS"].includes(type ?? "")) {
      return NextResponse.json(
        { error: "Tipe tidak valid. Pilih: PEMASUKAN, PENGELUARAN, ASET, PINDAH_AKUN, atau LIABILITAS." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Buat batch — status PENDING dulu
    const batch = await prisma.uploadBatch.create({
      data: {
        filename: file.name,
        type: type as "PEMASUKAN" | "PENGELUARAN" | "ASET" | "PINDAH_AKUN" | "LIABILITAS",
        status: "PENDING",
      },
    });
    batchId = batch.id;

    let totalRows = 0;
    let applied = 0;

    // ── PEMASUKAN ────────────────────────────────────────
    if (type === "PEMASUKAN") {
      const rows = parsePemasukan(buffer);
      const rules = await fetchActiveRules("PEMASUKAN");
      totalRows = rows.length;

      const enriched = rows.map((r) => {
        if (!r.liniBisnis || r.liniBisnis.trim() === "") {
          const matched = applyRules(r.keterangan, rules);
          if (matched) { applied++; return { ...r, liniBisnis: matched }; }
        }
        return r;
      });

      await prisma.pemasukan.createMany({
        data: enriched.map((r) => ({ ...r, uploadBatchId: batch.id })),
      });

    // ── PENGELUARAN ──────────────────────────────────────
    } else if (type === "PENGELUARAN") {
      const rows = parsePengeluaran(buffer);
      const rules = await fetchActiveRules("PENGELUARAN");
      totalRows = rows.length;

      const enriched = rows.map((r) => {
        if (!r.kategori || r.kategori.trim() === "") {
          const matched = applyRules(r.nama, rules);
          if (matched) { applied++; return { ...r, kategori: matched }; }
        }
        return r;
      });

      await prisma.pengeluaran.createMany({
        data: enriched.map((r) => ({ ...r, uploadBatchId: batch.id })),
      });

    // ── ASET ─────────────────────────────────────────────
    } else if (type === "ASET") {
      const rows = parseAset(buffer);
      totalRows = rows.length;
      await prisma.aset.createMany({
        data: rows.map((r) => ({ ...r, uploadBatchId: batch.id })),
      });

    // ── PINDAH AKUN (TRANSFER KAS/BANK) ──────────────────
    } else if (type === "PINDAH_AKUN") {
      const rows = parsePindahAkun(buffer);
      totalRows = rows.length;
      await prisma.pindahAkun.createMany({
        data: rows.map((r) => ({ ...r, uploadBatchId: batch.id })),
      });

    // ── LIABILITAS (KEWAJIBAN / HUTANG) ──────────────────
    } else if (type === "LIABILITAS") {
      const rows = parseLiabilitas(buffer);
      const rules = await fetchActiveRules("LIABILITAS");
      totalRows = rows.length;

      const enriched = rows.map((r) => {
        if (!r.kategori || r.kategori.trim() === "" || r.kategori.toLowerCase() === "lainnya") {
          const matched =
            applyRules(r.nama, rules) ||
            (r.pihakPemberi ? applyRules(r.pihakPemberi, rules) : null);
          if (matched) {
            applied++;
            return { ...r, kategori: matched };
          }
        }
        return r;
      });

      await prisma.liabilitas.createMany({
        data: enriched.map((r) => ({ ...r, uploadBatchId: batch.id })),
      });
    }

    // ── Update batch jadi PROCESSED ───────────────────
    await prisma.uploadBatch.update({
      where: { id: batch.id },
      data: { status: "PROCESSED", totalRows },
    });

    return NextResponse.json({
      success: true,
      batchId: batch.id,
      totalRows,
      appliedRules: applied,
      message: `${totalRows} baris berhasil diproses.${applied > 0 ? ` ${applied} baris dikategorikan otomatis.` : ""}`,
    });

  } catch (error) {
    console.error("[UPLOAD_ERROR]", error);

    // ── Jika batch sudah terbuat, tandai sebagai FAILED ──
    if (batchId) {
      try {
        await prisma.uploadBatch.update({
          where: { id: batchId },
          data: { status: "FAILED" },
        });
      } catch {
        // ignore update error
      }
    }

    const message = error instanceof Error ? error.message : "Terjadi kesalahan saat memproses file.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

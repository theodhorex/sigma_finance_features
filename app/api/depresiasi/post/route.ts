import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TAG_SALDO_AWAL_ASET, buildPenyusutanBulanan, tagDepresiasi } from "@/lib/saldoAwal";

/**
 * POST /api/depresiasi/post  { year: number, month: number (0-11) }
 * Memposting penyusutan bulan tersebut (setelah cutoff saldo awal aset) sebagai jurnal seimbang:
 * Dr Modal Pemilik / Cr Akumulasi Penyusutan Aset Tetap. Idempoten per (year, month).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const year = Number(body?.year);
    const month = Number(body?.month);
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 0 || month > 11) {
      return NextResponse.json({ error: "year dan month (0-11) wajib diisi." }, { status: 400 });
    }

    const pembukaan = await prisma.jurnalNeraca.findFirst({
      where: { sumber: "SALDO_AWAL", deskripsi: { startsWith: TAG_SALDO_AWAL_ASET } },
      select: { tanggal: true },
    });
    if (!pembukaan) {
      return NextResponse.json(
        { error: "Belum ada saldo awal aset. Upload file acuan Aset atau jalankan /api/saldo-awal/rebuild dulu." },
        { status: 409 }
      );
    }

    const rows = await prisma.aset.findMany();
    const drafts = buildPenyusutanBulanan(
      rows.map((a) => ({
        hargaBeli: Number(a.hargaBeli),
        nilaiResidu: a.nilaiResidu === null ? null : Number(a.nilaiResidu),
        umurEkonomisThn: a.umurEkonomisThn,
        tahunPembelian: a.tahunPembelian,
      })),
      year,
      month,
      pembukaan.tanggal
    );

    await prisma.$transaction(async (tx) => {
      await tx.jurnalNeraca.deleteMany({ where: { deskripsi: { startsWith: tagDepresiasi(year, month) } } });
      if (drafts.length > 0) await tx.jurnalNeraca.createMany({ data: drafts });
    });

    return NextResponse.json({ success: true, year, month, jurnal: drafts.length, nominal: drafts[0]?.nominal ?? 0 });
  } catch (e) {
    console.error("[DEPRESIASI_POST_ERROR]", e);
    return NextResponse.json({ error: "Gagal memposting penyusutan." }, { status: 500 });
  }
}

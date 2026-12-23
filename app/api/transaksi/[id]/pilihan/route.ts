// Pilihan manual hasil review: menimpa saran mesin untuk SATU transaksi, wajib beralasan.
// Setelah disimpan, bulan transaksi dihitung ulang. Bulan terkunci ditolak. Rekening milik lini utama terkunci INPUT.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bangunUlang } from "@/lib/mesin";
import { bulanTerkunciLini, liniUtama } from "@/lib/company";
import { bulanDariTanggal } from "@/lib/periode";

type Body = { keputusan?: "INPUT" | "TIDAK_INPUT" | null; akun?: string | null; alasan?: string };

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as Body;
  const t = await prisma.transaksi.findUnique({ where: { id } });
  if (!t) return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  if (t.arah === "PINDAH") return NextResponse.json({ error: "Pindah Akun ditentukan oleh akun rekening, bukan pilihan manual." }, { status: 400 });

  const hapus = body.keputusan == null && !body.akun; // kosong = batalkan pilihan manual
  const alasan = (body.alasan ?? "").trim();
  if (!hapus && alasan.length < 5) return NextResponse.json({ error: "Alasan wajib diisi (minimal 5 huruf) bila memilih manual." }, { status: 400 });
  if (body.keputusan && !["INPUT", "TIDAK_INPUT"].includes(body.keputusan)) return NextResponse.json({ error: "Keputusan harus INPUT atau TIDAK_INPUT." }, { status: 400 });
  if (body.akun) {
    const ada = await prisma.akun.findUnique({ where: { kode: body.akun } });
    if (!ada) return NextResponse.json({ error: `Akun ${body.akun} tidak ada.` }, { status: 400 });
  }
  const rek = await prisma.rekening.findFirst({ where: { nama: t.rekening } });
  const utama = await liniUtama();
  if (rek?.pemilik === "UTAMA" && utama.selaluDicatat && body.keputusan === "TIDAK_INPUT") {
    return NextResponse.json({ error: `Transaksi dari/ke rekening ${utama.nama} selalu Input dan tidak bisa diubah.` }, { status: 400 });
  }
  const bulan = bulanDariTanggal(t.tanggal);
  if (await bulanTerkunciLini(utama.id, bulan)) return NextResponse.json({ error: `Periode ${bulan} sudah dikunci. Buka kunci dulu.` }, { status: 409 });

  await prisma.transaksi.update({
    where: { id },
    data: hapus
      ? { keputusanManual: null, alasanManual: null, akunDebitKode: null, akunKreditKode: null, dipilihManual: false }
      : {
        keputusanManual: body.keputusan ?? null, alasanManual: alasan, dipilihManual: true,
        akunDebitKode: t.arah === "KELUAR" ? body.akun ?? null : null,
        akunKreditKode: t.arah === "MASUK" ? body.akun ?? null : null,
      },
  });
  try {
    return NextResponse.json({ ok: true, hitung: await bangunUlang(bulan) });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menghitung ulang." }, { status: 500 });
  }
}

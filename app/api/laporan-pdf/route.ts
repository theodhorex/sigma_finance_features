import { NextRequest, NextResponse } from "next/server";
import { buildLaporan } from "@/lib/laporan";

const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

/** Format PDF memakai sumber yang sama dengan /api/laporan (JurnalNeraca), hanya bentuknya diringkas. */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const year = parseInt(searchParams.get("year") ?? String(now.getFullYear()));
  const month = parseInt(searchParams.get("month") ?? String(now.getMonth()));

  // F-09: Validasi range month (0-11)
  if (month < 0 || month > 11) {
    return NextResponse.json(
      { error: "Parameter month harus antara 0 (Januari) dan 11 (Desember)." },
      { status: 400 }
    );
  }

  const lap = await buildLaporan(year, month, "SEMUA");
  const n = lap.neraca;

  return NextResponse.json({
    generatedAt: lap.generatedAt,
    period: { year, month, label: `${BULAN[month]} ${year}` },
    neraca: {
      aset: n.asetDariJurnal.map((x) => ({ kategori: x.kategoriTujuan, total: Math.round(x.saldo) })),
      totalAset: n.totalAset,
      liabilitas: n.liabilitasDariJurnal.map((l) => ({ kategori: l.kategoriTujuan, total: Math.round(l.saldo) })),
      totalLiabilitas: n.totalLiabilitas,
      ekuitas: {
        modalPemilik: n.ekuitas.modalPemilik,
        labaDitahan: n.ekuitas.labaDitahan,
        labaRugiBerjalan: n.ekuitas.labaRugiBerjalan,
      },
      totalEkuitas: n.ekuitas.total,
      isBalanced: n.isBalanced,
    },
    labaRugi: lap.labaRugi,
  });
}

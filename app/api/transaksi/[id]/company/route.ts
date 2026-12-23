// Pilihan lini manual untuk SATU transaksi (hanya yang bukan Input lini utama). "" = batalkan pilihan.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bangunUlang } from "@/lib/mesin";
import { liniAktif, liniTerkunci, liniUtama, ID_BELUM } from "@/lib/company";
import { bulanDariTanggal } from "@/lib/periode";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { company?: string };
  const pilihan = (body.company ?? "").trim();
  const t = await prisma.transaksi.findUnique({ where: { id } });
  if (!t) return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  if (t.arah === "PINDAH") return NextResponse.json({ error: "Pindah Akun mengikuti pemilik rekeningnya, bukan pilihan manual." }, { status: 400 });
  const utama = await liniUtama();
  if (t.keputusan === "INPUT") return NextResponse.json({ error: `Transaksi ini dicatat di ${utama.nama} (Input), jadi lininya ${utama.nama}. Ubah keputusannya dulu bila ingin dipindah.` }, { status: 400 });
  const lain = (await liniAktif()).filter((c) => c.id !== utama.id);
  if (pilihan && !["ALOKASI", ID_BELUM, ...lain.map((c) => c.id)].includes(pilihan)) return NextResponse.json({ error: "Lini tidak valid." }, { status: 400 });
  const bulan = bulanDariTanggal(t.tanggal);
  const kunci = await liniTerkunci(bulan);
  if ((t.companyId && kunci.has(t.companyId)) || (pilihan && kunci.has(pilihan)) || (pilihan === "ALOKASI" && lain.some((c) => c.ikutAlokasi && kunci.has(c.id)))) {
    return NextResponse.json({ error: `Bulan ${bulan} sudah dikunci untuk lini terkait. Buka kuncinya dulu.` }, { status: 409 });
  }
  await prisma.transaksi.update({ where: { id }, data: { companyManual: pilihan || null } });
  try { return NextResponse.json({ ok: true, hitung: await bangunUlang(bulan) }); }
  catch (error) { console.error(error); return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menghitung ulang." }, { status: 500 }); }
}

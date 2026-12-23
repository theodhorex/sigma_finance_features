// Aksi massal Menunggu Klasifikasi untuk satu bulan:
//  - { bulan, aksi: "alokasi" }                           : transaksi menunggu dari kategori bertanda Alokasi dibagi ke lini penerima
//  - { bulan, aksi: "company", company, kategori? }       : transaksi menunggu (bila kategori diisi: itu saja) dipindah ke satu lini
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bangunUlang } from "@/lib/mesin";
import { liniAktif, liniTerkunci, liniUtama } from "@/lib/company";
import { bulanValid, rentang } from "@/lib/periode";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { bulan?: string; aksi?: string; company?: string; kategori?: string };
  const bulan = bulanValid(b.bulan);
  if (!bulan) return NextResponse.json({ error: "Bulan tidak valid." }, { status: 400 });
  const utama = await liniUtama();
  const lain = (await liniAktif()).filter((c) => c.id !== utama.id);
  const kunci = await liniTerkunci(bulan);
  if (lain.some((c) => kunci.has(c.id))) return NextResponse.json({ error: `Bulan ${bulan} sudah dikunci untuk salah satu lini. Buka kunci dulu.` }, { status: 409 });
  const { mulai, berikut } = rentang(bulan);
  const dasar = { tanggal: { gte: mulai, lt: berikut }, companyStatus: "TERTAHAN", keputusan: { not: "INPUT" as const }, arah: { in: ["MASUK", "KELUAR"] as ("MASUK" | "KELUAR")[] } };
  let jumlah = 0;
  if (b.aksi === "alokasi") {
    // Dengan `kategori`: alokasikan kategori pilihan itu saja (walau belum bertanda Alokasi di Pengaturan).
    const kat = b.kategori ? [b.kategori] : (await prisma.kamusKategori.findMany({ where: { arah: "KELUAR", alokasi: true }, select: { nama: true } })).map((k) => k.nama);
    if (kat.length === 0) return NextResponse.json({ error: "Belum ada kategori bertanda Alokasi di Kamus Kategori." }, { status: 400 });
    jumlah = (await prisma.transaksi.updateMany({ where: { ...dasar, arah: "KELUAR", kategori: { in: kat } }, data: { companyManual: "ALOKASI" } })).count;
    if (jumlah === 0) return NextResponse.json({ ok: true, jumlah, hitung: null, pesan: b.kategori ? `Tidak ada transaksi keluar berkategori "${b.kategori}" yang menunggu di bulan ini.` : `Tidak ada transaksi menunggu dari kategori bertanda Alokasi (${kat.join(", ")}). Pilih kategorinya di dropdown lalu klik "Alokasi kategori ini", atau pindahkan langsung ke satu lini.` });
  } else if (b.aksi === "company") {
    if (!b.company || !lain.some((c) => c.id === b.company)) return NextResponse.json({ error: "Pilih lini tujuan." }, { status: 400 });
    jumlah = (await prisma.transaksi.updateMany({ where: { ...dasar, ...(b.kategori ? { kategori: b.kategori } : {}) }, data: { companyManual: b.company } })).count;
  } else return NextResponse.json({ error: "aksi harus 'alokasi' atau 'company'." }, { status: 400 });
  try { return NextResponse.json({ ok: true, jumlah, hitung: await bangunUlang(bulan) }); }
  catch (error) { console.error(error); return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menghitung ulang." }, { status: 500 }); }
}

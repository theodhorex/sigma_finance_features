// Tambah / hapus faktur pajak. Bulan terkunci ditolak. Jurnal PPN dibuat saat "Hitung ulang" bulan terkait.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bulanValid } from "@/lib/periode";
import { parseAngka } from "@/lib/format";
import { bersihkanBerkasDisk } from "@/lib/faktur-berkas";
import { bulanTerkunciLini, liniAktif, liniUtama } from "@/lib/company";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  const masa = bulanValid(b.masaPajak);
  if (!b.nomor?.trim()) return NextResponse.json({ error: "Nomor faktur wajib." }, { status: 400 });
  if (!masa) return NextResponse.json({ error: "Masa pajak tidak valid (yyyy-mm)." }, { status: 400 });
  if (!["KELUARAN", "MASUKAN"].includes(b.jenis)) return NextResponse.json({ error: "Jenis faktur tidak valid." }, { status: 400 });
  const tanggal = new Date(`${b.tanggal}T00:00:00.000Z`);
  if (Number.isNaN(tanggal.getTime())) return NextResponse.json({ error: "Tanggal faktur tidak valid." }, { status: 400 });
  const dpp = parseAngka(b.dpp), ppn = parseAngka(b.ppn);
  if (!Number.isFinite(dpp) || !Number.isFinite(ppn) || dpp < 0 || ppn < 0) return NextResponse.json({ error: "DPP dan PPN harus angka." }, { status: 400 });
  const utama = await liniUtama();
  const companyId = b.companyId || utama.id;
  const lini = (await liniAktif()).find((c) => c.id === companyId);
  if (!lini || !lini.fiturPpn) return NextResponse.json({ error: "Lini usaha faktur tidak valid, atau fitur PPN lini itu dimatikan." }, { status: 400 });
  if (b.jenis === "MASUKAN" && !b.dibayarDari && companyId === utama.id) return NextResponse.json({ error: "Faktur masukan wajib memilih rekening pembayar." }, { status: 400 });
  if (companyId !== utama.id && b.proyekId) return NextResponse.json({ error: `Proyek baru bisa dikaitkan ke faktur ${utama.nama} (lini utama).` }, { status: 400 });
  if (await bulanTerkunciLini(companyId, masa)) return NextResponse.json({ error: `Periode ${masa} terkunci.` }, { status: 409 });
  const ada = await prisma.faktur.findUnique({ where: { companyId_jenis_nomor: { companyId, jenis: b.jenis as "KELUARAN" | "MASUKAN", nomor: b.nomor.trim() } } });
  if (ada) return NextResponse.json({ error: "Nomor faktur ini sudah ada di lini yang sama." }, { status: 409 });
  const baru = await prisma.faktur.create({ data: {
    companyId, jenis: b.jenis as "KELUARAN" | "MASUKAN", nomor: b.nomor.trim(), tanggal, masaPajak: masa, pihak: b.pihak ?? "", dpp, ppn,
    proyekId: b.jenis === "KELUARAN" && b.proyekId ? b.proyekId : null, kode: b.jenis === "KELUARAN" ? b.kode || null : null, dibayarDari: b.jenis === "MASUKAN" ? b.dibayarDari || null : null,
  } });
  return NextResponse.json({ ok: true, id: baru.id });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const f = id ? await prisma.faktur.findUnique({ where: { id } }) : null;
  if (!f) return NextResponse.json({ error: "Faktur tidak ditemukan." }, { status: 404 });
  if (await bulanTerkunciLini(f.companyId, f.masaPajak)) return NextResponse.json({ error: `Periode ${f.masaPajak} terkunci.` }, { status: 409 });
  await prisma.faktur.delete({ where: { id: f.id } });
  await bersihkanBerkasDisk(f.berkasPath);
  return NextResponse.json({ ok: true });
}

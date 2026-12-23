// Tambah baris piutang / proyek secara manual.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { JENIS_PIUTANG } from "@/lib/piutang-engine";
import { daftarCompany } from "@/lib/company";
import { parseAngka } from "@/lib/format";
import { tanggalUtc } from "@/lib/periode";

const teks = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const tanggal = (v: unknown) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks(v)); return m ? tanggalUtc(Number(m[1]), Number(m[2]), Number(m[3])) : null; };
const tolak = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const nama = teks(b.nama), harga = parseAngka(b.harga);
  if (!nama || nama.length > 190) return tolak("Nama wajib diisi (maksimal 190 huruf).");
  if (!Number.isFinite(harga) || harga <= 0) return tolak("Nilai harus angka lebih dari 0.");
  const jenis = JENIS_PIUTANG.find((x) => x === b.jenis);
  if (!jenis) return tolak("Pilih jenis.");
  const lini = (await daftarCompany()).find((c) => c.id === b.companyId && c.aktif && !c.teknis);
  if (!lini) return tolak("Pilih lini usaha.");
  const mulai = tanggal(b.tanggalMulai), selesai = tanggal(b.tanggalSelesai);
  if (mulai && selesai && selesai < mulai) return tolak("Tanggal selesai lebih awal dari tanggal mulai.");
  if (await prisma.proyek.findUnique({ where: { nama } })) return tolak("Nama itu sudah dipakai.", 409);
  const nomor = ((await prisma.proyek.aggregate({ _max: { nomor: true } }))._max.nomor ?? 0) + 1;
  // atasNama UTAMA = pendapatannya diakui di pembukuan lini utama saat tanggal selesai terisi; lini lain tidak boleh ikut ke sana.
  await prisma.proyek.create({ data: { nomor, nama, klien: teks(b.klien) || null, atasNama: lini.utama ? "UTAMA" : "PERORANGAN", status: teks(b.status) || "Sedang berjalan", harga, tanggalMulai: mulai, tanggalSelesai: selesai, catatan: teks(b.catatan) || null, jenis, companyId: lini.id } });
  return NextResponse.json({ ok: true });
}

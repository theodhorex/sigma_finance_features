import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bulanDikunci, imporBerkas } from "@/lib/impor-simpan";

export async function GET() {
  try {
    const batches = await prisma.importBatch.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    return NextResponse.json(batches);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Gagal mengambil riwayat impor." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "File tidak ditemukan." }, { status: 400 });
    const nama = file.name.toLowerCase();
    if (!nama.endsWith(".xlsx") && !nama.endsWith(".csv")) {
      return NextResponse.json({ error: "Format file tidak didukung. Gunakan .xlsx atau .csv." }, { status: 400 });
    }
    if (file.size === 0) return NextResponse.json({ error: "Berkas kosong." }, { status: 400 });
    if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: "Ukuran file melebihi 10 MB." }, { status: 400 });

    let peta: Record<string, string> | undefined;
    const kiriman = form.get("peta");
    if (typeof kiriman === "string") {
      try { peta = Object.fromEntries(Object.entries(JSON.parse(kiriman) as object).filter(([, v]) => typeof v === "string")) as Record<string, string>; }
      catch { return NextResponse.json({ error: "Pemetaan kolom tidak terbaca." }, { status: 400 }); }
    }
    const hasil = await imporBerkas(Buffer.from(await file.arrayBuffer()), file.name, peta);
    return NextResponse.json(hasil.body, { status: hasil.status });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Gagal menyimpan file." }, { status: 500 });
  }
}

/** Menghapus satu batch impor beserta barisnya (jurnal periode terkait perlu dihitung ulang). */
export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id batch wajib." }, { status: 400 });
  try {
    const batch = await prisma.importBatch.findUnique({ where: { id } });
    if (!batch) return NextResponse.json({ error: "Batch tidak ditemukan." }, { status: 404 });
    const tgl = await prisma.transaksi.findMany({ where: { batchId: id }, select: { tanggal: true } });
    if (await bulanDikunci(tgl.map((t) => t.tanggal))) {
      return NextResponse.json({ error: "Batch berisi transaksi pada periode yang dikunci." }, { status: 409 });
    }
    await prisma.$transaction([prisma.transaksi.deleteMany({ where: { batchId: id } }), prisma.importBatch.delete({ where: { id } })]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Gagal menghapus batch." }, { status: 500 });
  }
}

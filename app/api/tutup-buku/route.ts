// Tutup buku / batalkan (khusus admin).
import { NextRequest, NextResponse } from "next/server";
import { penggunaSaatIni } from "@/lib/auth";
import { batalTutupBuku, tutupBuku } from "@/lib/tutup-buku";

export async function POST(req: NextRequest) {
  const akun = await penggunaSaatIni();
  if (akun?.peran !== "ADMIN") return NextResponse.json({ error: "Hanya admin yang boleh melakukan ini." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { company?: string; tahun?: number; aksi?: string };
  if (!b.company || !Number.isInteger(b.tahun) || (b.aksi !== "tutup" && b.aksi !== "batal")) return NextResponse.json({ error: "Permintaan tidak lengkap." }, { status: 400 });
  try {
    const h = b.aksi === "tutup" ? await tutupBuku(b.company, b.tahun!, akun.username) : await batalTutupBuku(b.company, b.tahun!);
    return h.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: h.error }, { status: h.status });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Gagal." }, { status: 409 });
  }
}

// Unggah berkas Persediaan. multipart: jenis, berkas, company (bawaan, opsional), langkah = "pratinjau" | "simpan", peta (JSON, untuk simpan).
import { NextRequest, NextResponse } from "next/server";
import { pratinjau, simpanBerkas } from "@/lib/persediaan-simpan";
import type { Jenis } from "@/lib/persediaan-impor";

const JENIS: Jenis[] = ["produk", "bom", "nota", "penjualan"];

export async function POST(req: NextRequest) {
  const f = await req.formData().catch(() => null);
  const jenis = String(f?.get("jenis") ?? "") as Jenis;
  const berkas = f?.get("berkas");
  if (!JENIS.includes(jenis)) return NextResponse.json({ error: "Jenis tidak valid." }, { status: 400 });
  if (!(berkas instanceof File) || berkas.size === 0) return NextResponse.json({ error: "Berkas belum dipilih." }, { status: 400 });
  if (berkas.size > 20 * 1024 * 1024) return NextResponse.json({ error: "Berkas maksimal 20 MB." }, { status: 400 });
  const isi = Buffer.from(await berkas.arrayBuffer());
  try {
    if (String(f?.get("langkah")) === "simpan") {
      const peta = JSON.parse(String(f?.get("peta") ?? "{}")) as Record<string, string>;
      const company = String(f?.get("company") ?? "") || null;
      return NextResponse.json({ ok: true, hasil: await simpanBerkas(jenis, isi, berkas.name, peta, company) });
    }
    return NextResponse.json({ ok: true, pratinjau: await pratinjau(jenis, isi, berkas.name) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Gagal membaca berkas." }, { status: 400 });
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUsdIdrRate } from "@/lib/server/kurs";
import { muatAkun, muatRuleAktif } from "@/lib/server/rules";
import { MAX_FILE_BYTES, TIPE_UPLOAD, simpanUpload, siapkanUpload, type KonteksUpload, type LiabilitasAda } from "@/lib/server/upload";
import type { TipeUpload } from "@/lib/server/types";

// POST /api/upload   (multipart/form-data)
//   file  : .csv / .xlsx / .xls  (maks 10 MB)
//   type  : PEMASUKAN | PENGELUARAN | ASET | PINDAH_AKUN (atau TRANSFER) | LIABILITAS
//   mode  : preview (default, tidak menulis apa pun) | save
export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Body harus multipart/form-data." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "File wajib diunggah (field \"file\")." }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "File kosong." }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: `File terlalu besar. Maksimum ${MAX_FILE_BYTES / 1024 / 1024} MB.` }, { status: 413 });
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!["csv", "xlsx", "xls"].includes(ext)) return NextResponse.json({ error: "Format file tidak didukung. Gunakan .xlsx, .xls, atau .csv." }, { status: 415 });

  const rawType = String(form.get("type") ?? "").trim().toUpperCase();
  const type = (rawType === "TRANSFER" ? "PINDAH_AKUN" : rawType) as TipeUpload;
  if (!TIPE_UPLOAD.includes(type)) return NextResponse.json({ error: `Tipe tidak valid. Pilih: ${TIPE_UPLOAD.join(", ")}.` }, { status: 400 });
  const mode = String(form.get("mode") ?? "preview").trim().toLowerCase();
  if (mode !== "preview" && mode !== "save") return NextResponse.json({ error: 'Mode harus "preview" atau "save".' }, { status: 400 });

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const [rules, akunByNama, usdRate] = await Promise.all([muatRuleAktif(prisma), muatAkun(prisma), getUsdIdrRate()]);
    const ctx: KonteksUpload = {
      rules, akunByNama, usdRate, sekarang: new Date(),
      fingerprintAda: async (t, fps) => {
        const found = new Set<string>();
        const model = { PEMASUKAN: prisma.pemasukan, PENGELUARAN: prisma.pengeluaran, PINDAH_AKUN: prisma.pindahAkun }[t as "PEMASUKAN" | "PENGELUARAN" | "PINDAH_AKUN"];
        if (!model) return found;
        for (let i = 0; i < fps.length; i += 1000) {
          const rows = await (model as typeof prisma.pemasukan).findMany({ where: { fingerprint: { in: fps.slice(i, i + 1000) } }, select: { fingerprint: true } });
          for (const r of rows) if (r.fingerprint) found.add(r.fingerprint);
        }
        return found;
      },
      liabilitasAda: async (kunci) => {
        const found = new Map<string, LiabilitasAda>();
        for (let i = 0; i < kunci.length; i += 1000) {
          const rows = await prisma.liabilitas.findMany({
            where: { kunciAcuan: { in: kunci.slice(i, i + 1000) } },
            select: { id: true, kunciAcuan: true, nominal: true, terbayar: true, jatuhTempo: true, bungaPersen: true, catatan: true },
          });
          for (const r of rows) {
            found.set(r.kunciAcuan as string, { id: r.id, nominal: Number(r.nominal), terbayar: Number(r.terbayar), jatuhTempo: r.jatuhTempo, bungaPersen: r.bungaPersen === null ? null : Number(r.bungaPersen), catatan: r.catatan });
          }
        }
        return found;
      },
      kodeAsetAda: async (kode) => {
        if (kode.length === 0) return new Set();
        const rows = await prisma.aset.findMany({ where: { kode: { in: kode } }, select: { kode: true } });
        return new Set(rows.map((r) => r.kode as string));
      },
      asetAda: async ({ kode, nama }) => {
        const rows = await prisma.aset.findMany({
          where: { OR: [{ kode: { in: kode } }, { namaAset: { in: nama } }, { pengeluaranId: { not: null } }] },
          select: { id: true, namaAset: true, kode: true, noSeri: true, spesifikasi: true, lokasi: true, supplier: true, keterangan: true, imageUrl: true, hargaBeli: true, tahunPembelian: true, umurEkonomisThn: true, nilaiResidu: true, pengeluaranId: true },
        });
        return rows.map(({ pengeluaranId, hargaBeli, nilaiResidu, ...r }) => ({ ...r, hargaBeli: Number(hargaBeli), nilaiResidu: nilaiResidu === null ? null : Number(nilaiResidu), dariPengeluaran: pengeluaranId !== null }));
      },
    };

    const siap = await siapkanUpload(type, buffer, ctx);
    const ringkas = {
      type, totalRows: siap.totalRows, validRows: siap.rows.length, failedRows: siap.errors.length,
      duplicateRows: siap.duplikat.length, categorizedRows: siap.dikategorikan, asetDidaftarkan: siap.asetDidaftarkan,
      diperbarui: siap.diperbarui, tanpaPerubahan: siap.tanpaPerubahan, peringatan: siap.peringatan.slice(0, 100),
      errors: siap.errors.slice(0, 100), duplicates: siap.duplikat.slice(0, 100),
    };

    if (mode === "preview") {
      return NextResponse.json({ mode: "preview", ...ringkas, sample: siap.rows.slice(0, 20).map((r) => ({ baris: r.excelRow, ...r.data, id: undefined })), jurnalGrup: siap.rows.reduce((s, r) => s + r.groups.length, 0) });
    }
    if (siap.rows.length === 0 && siap.errors.length === 0 && siap.duplikat.length > 0) {
      return NextResponse.json({ mode: "save", saved: false, message: "Semua baris sudah pernah diunggah; tidak ada yang disimpan.", ...ringkas });
    }
    if (siap.rows.length === 0 && siap.errors.length === 0 && siap.diperbarui === 0 && siap.tanpaPerubahan > 0) {
      return NextResponse.json({ mode: "save", saved: false, message: `Semua baris ${type === "ASET" ? "Aset" : "Liabilitas"} sudah ada; tidak ada yang berubah.`, ...ringkas });
    }
    const hasil = await simpanUpload(prisma, file.name, siap, akunByNama, ctx.sekarang);
    return NextResponse.json({ mode: "save", ...hasil, errors: ringkas.errors, duplicates: ringkas.duplicates, peringatan: ringkas.peringatan }, { status: hasil.status === "PROCESSED" ? 201 : 422 });
  } catch (e) {
    console.error("[POST /api/upload]", e);
    return NextResponse.json({ error: "Terjadi kesalahan saat memproses file." }, { status: 500 });
  }
}

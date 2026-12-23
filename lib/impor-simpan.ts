// Menyimpan transaksi dari berkas atau ketikan manual.
// Berkas dikenali: (1) ekspor tiga berkas (Pemasukan / Pengeluaran / Pindah Akun), (2) templat sistem,
// (3) pemetaan kolom yang pernah disimpan, (4) selain itu pengguna diminta memetakan kolom.
import type { ArahTransaksi } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { bacaBerkas } from "@/lib/impor";
import { bacaBarisUmum, bacaLembar, berbentukTemplat, kurangMedan, olahUmum, tebakPeta, type BarisUmum, type PetaKolom } from "@/lib/impor-umum";
import { bulanDariTanggal, labelBulan } from "@/lib/periode";

type Ditolak = { baris: number; alasan: string };
export type HasilSimpan =
  | { status: 200; body: { batchId: string; arah: string; periode: string | null; totalBaris: number; tersimpan: number; ditolak: number; contohDitolak: Ditolak[] } }
  | { status: 200; body: { perluPemetaan: true; header: string[]; peta: PetaKolom; contoh: Record<string, unknown>[] } }
  | { status: 400 | 409; body: { error: string; ditolak?: Ditolak[] } };

const periodeTerbanyak = (baris: { tanggal: Date }[]) => {
  const n = new Map<string, number>();
  for (const b of baris) n.set(bulanDariTanggal(b.tanggal), (n.get(bulanDariTanggal(b.tanggal)) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};

async function sudahAda(hash: string): Promise<HasilSimpan | null> {
  const k = await prisma.importBatch.findFirst({ where: { hashBerkas: { in: [hash, `${hash}:MASUK`, `${hash}:KELUAR`, `${hash}:PINDAH`] } } });
  return k ? { status: 409, body: { error: `File ini sudah pernah diimpor (${k.namaFile}, ${k.createdAt.toISOString().slice(0, 10)}). Hapus batch lama dulu bila ingin mengimpor ulang.` } } : null;
}

/** Satu batch per arah. */
async function simpanBaris(namaFile: string, hash: string, baris: BarisUmum[], ditolak: Ditolak[], totalBaris: number, satuArah: boolean): Promise<HasilSimpan> {
  if (!baris.length) return { status: 400, body: { error: "Tidak ada baris yang valid.", ditolak: ditolak.slice(0, 20) } };
  const arahAda = (["MASUK", "KELUAR", "PINDAH"] as ArahTransaksi[]).filter((a) => baris.some((b) => b.arah === a));
  const ids = await prisma.$transaction(async (tx) => {
    const hasil: string[] = [];
    for (const [i, arah] of arahAda.entries()) {
      const isi = baris.filter((b) => b.arah === arah);
      const batch = await tx.importBatch.create({
        data: {
          namaFile, hashBerkas: satuArah ? hash : `${hash}:${arah}`, arah, periode: periodeTerbanyak(isi), status: "SELESAI",
          totalBaris: arahAda.length === 1 ? totalBaris : isi.length, berhasil: isi.length, gagal: i === 0 ? ditolak.length : 0,
        },
      });
      await tx.transaksi.createMany({ data: isi.map((r) => ({ ...r, batchId: batch.id })) });
      hasil.push(batch.id);
    }
    return hasil;
  }, { timeout: 120000 });
  return {
    status: 200,
    body: {
      batchId: ids[0], arah: arahAda.join(" + "), periode: periodeTerbanyak(baris), totalBaris,
      tersimpan: baris.length, ditolak: ditolak.length, contohDitolak: ditolak.slice(0, 10),
    },
  };
}

export async function imporBerkas(buffer: Buffer, namaFile: string, petaKiriman?: PetaKolom): Promise<HasilSimpan> {
  const tigaBerkas = petaKiriman ? { error: "" } : bacaBerkas(buffer, namaFile);
  if (!("error" in tigaBerkas)) {
    const h = tigaBerkas;
    return (await sudahAda(h.hash)) ?? simpanBaris(namaFile, h.hash, h.baris.map((b) => ({ ...b, arah: h.arah })), h.ditolak, h.totalBaris, true);
  }
  const l = bacaLembar(buffer);
  if ("error" in l) return { status: 400, body: { error: l.error } };
  const kembar = await sudahAda(l.hash);
  if (kembar) return kembar;

  let peta = petaKiriman;
  if (!peta) {
    const simpanan = await prisma.pemetaanKolom.findUnique({ where: { jenis_sidik: { jenis: "transaksi", sidik: l.sidik } } });
    if (simpanan) peta = JSON.parse(simpanan.peta) as PetaKolom;
    else if (berbentukTemplat(l.header)) peta = tebakPeta(l.header);
    else return { status: 200, body: { perluPemetaan: true, header: l.header, peta: tebakPeta(l.header), contoh: l.baris.slice(0, 5) } };
  }
  peta = Object.fromEntries(Object.entries(peta).filter(([k, v]) => k === "_arah" || l.header.includes(v)));
  const kurang = kurangMedan(peta);
  if (kurang.length) return { status: 400, body: { error: `Kolom wajib belum dipetakan: ${kurang.join(", ")}` } };
  const { baris, ditolak } = olahUmum(l, peta);
  const hasil = await simpanBaris(namaFile, l.hash, baris, ditolak, l.baris.length, false);
  // Pemetaan diingat hanya bila pengguna yang menentukannya dan ada baris yang masuk.
  if (petaKiriman && hasil.status === 200) {
    const data = { peta: JSON.stringify(peta), nama: namaFile.slice(0, 190) };
    await prisma.pemetaanKolom.upsert({ where: { jenis_sidik: { jenis: "transaksi", sidik: l.sidik } }, create: { jenis: "transaksi", sidik: l.sidik, ...data }, update: data });
  }
  return hasil;
}

// ---------------------------------------------------------------- ketik manual

export type Hasil = { ok: true } | { ok: false; error: string; status: number };
const tolak = (error: string, status = 400): Hasil => ({ ok: false, error, status });

/** Bulan yang sudah dikunci oleh lini mana pun tidak menerima perubahan data sumber. */
export async function bulanDikunci(tanggal: Date[]): Promise<string | null> {
  const bulan = [...new Set(tanggal.map(bulanDariTanggal))];
  const k = await prisma.periodeCompany.findFirst({ where: { status: "TERKUNCI", bulan: { in: bulan } } });
  return k?.bulan ?? null;
}

export async function tambahManual(isian: Record<string, unknown>): Promise<Hasil> {
  const r = bacaBarisUmum(isian, 0, "");
  if (typeof r === "string") return tolak(r);
  if (!String(isian.jenis ?? "").trim()) return tolak("Pilih jenis transaksi.");
  const kunci = await bulanDikunci([r.tanggal]);
  if (kunci) return tolak(`${labelBulan(kunci)} sudah dikunci. Buka kuncinya dulu.`, 409);
  const periode = bulanDariTanggal(r.tanggal), hash = `manual:${r.arah}:${periode}`;
  await prisma.$transaction(async (tx) => {
    const batch = await tx.importBatch.upsert({
      where: { hashBerkas: hash },
      create: { namaFile: `Ketik manual ${labelBulan(periode)}`, hashBerkas: hash, arah: r.arah, periode, status: "SELESAI", totalBaris: 1, berhasil: 1, gagal: 0 },
      update: { totalBaris: { increment: 1 }, berhasil: { increment: 1 } },
    });
    const { baris: _n, ...data } = r; void _n;
    await tx.transaksi.create({ data: { ...data, baris: batch.berhasil, batchId: batch.id } });
  });
  return { ok: true };
}

export async function hapusManual(id: string): Promise<Hasil> {
  const t = await prisma.transaksi.findUnique({ where: { id }, include: { batch: true } });
  if (!t || !t.batch.hashBerkas?.startsWith("manual:")) return tolak("Hanya transaksi ketikan manual yang bisa dihapus satu per satu.", 404);
  const kunci = await bulanDikunci([t.tanggal]);
  if (kunci) return tolak(`${labelBulan(kunci)} sudah dikunci. Buka kuncinya dulu.`, 409);
  await prisma.$transaction([
    prisma.transaksi.delete({ where: { id } }),
    prisma.importBatch.update({ where: { id: t.batchId }, data: { totalBaris: { decrement: 1 }, berhasil: { decrement: 1 } } }),
  ]);
  return { ok: true };
}

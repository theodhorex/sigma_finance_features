import "server-only";
import { prisma } from "@/lib/prisma";
import { formatCurrency, formatDate } from "@/lib/format";
import type { UploadDetail, UploadDetailSection } from "@/lib/types/upload-detail";

/** Batas baris per bagian yang dikirim ke browser. */
export const MAKS_BARIS_DETAIL = 200;

const uang = (v: { toString(): string }, mataUang: string) => formatCurrency(Number(v), mataUang);
const tgl = (d: Date | null) => (d ? formatDate(d) : "");
const teks = (s: string | null | undefined) => s ?? "";

/** Ubah errorDetails (JSON bebas) menjadi daftar { baris, pesan } yang aman; entri tak dikenal dibuang. */
export function normalisasiGalat(raw: unknown): { baris: number; pesan: string }[] {
  if (!Array.isArray(raw)) return [];
  const out: { baris: number; pesan: string }[] = [];
  for (const e of raw) {
    if (e && typeof e === "object" && typeof (e as { pesan?: unknown }).pesan === "string") {
      const baris = Number((e as { baris?: unknown }).baris);
      out.push({ baris: Number.isFinite(baris) ? baris : 0, pesan: (e as { pesan: string }).pesan });
    }
  }
  return out.slice(0, 200);
}

/** Isi sebuah unggahan: baris-baris yang tersimpan dari berkas itu, dikelompokkan per tipe. Null bila tidak ada. */
export async function getUploadDetail(id: string): Promise<UploadDetail | null> {
  const where = { uploadBatchId: id };
  const take = MAKS_BARIS_DETAIL;
  const batch = await prisma.uploadBatch.findUnique({ where: { id } });
  if (!batch) return null;

  const [pem, png, ast, pin, lia, nPem, nPng, nAst, nPin, nLia] = await Promise.all([
    prisma.pemasukan.findMany({ where, take, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] }),
    prisma.pengeluaran.findMany({ where, take, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] }),
    prisma.aset.findMany({ where, take, orderBy: [{ createdAt: "asc" }] }),
    prisma.pindahAkun.findMany({ where, take, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] }),
    prisma.liabilitas.findMany({ where, take, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] }),
    prisma.pemasukan.count({ where }),
    prisma.pengeluaran.count({ where }),
    prisma.aset.count({ where }),
    prisma.pindahAkun.count({ where }),
    prisma.liabilitas.count({ where }),
  ]);

  const semua: UploadDetailSection[] = [
    {
      key: "pemasukan", label: "Pemasukan", total: nPem,
      columns: [
        { key: "tanggal", label: "Tanggal" }, { key: "keterangan", label: "Keterangan" }, { key: "liniBisnis", label: "Lini Bisnis" },
        { key: "akun", label: "Akun Tujuan" }, { key: "total", label: "Total", numeric: true }, { key: "diterima", label: "Diterima", numeric: true },
        { key: "status", label: "Status" },
      ],
      rows: pem.map((r) => ({
        tanggal: tgl(r.tanggal), keterangan: r.keterangan, liniBisnis: r.liniBisnis, akun: r.akunTujuan,
        total: uang(r.total, r.mataUang), diterima: uang(r.diterima, r.mataUang), status: r.status.replace("_", " "),
      })),
    },
    {
      key: "pengeluaran", label: "Pengeluaran", total: nPng,
      columns: [
        { key: "tanggal", label: "Tanggal" }, { key: "nama", label: "Nama" }, { key: "kategori", label: "Kategori" },
        { key: "akun", label: "Sumber Akun" }, { key: "nominal", label: "Nominal", numeric: true },
      ],
      rows: png.map((r) => ({
        tanggal: tgl(r.tanggal), nama: r.nama, kategori: r.kategori, akun: r.sumberAkun, nominal: uang(r.nominal, r.mataUang),
      })),
    },
    {
      key: "aset", label: "Aset", total: nAst,
      columns: [
        { key: "nama", label: "Nama Aset" }, { key: "kode", label: "Kode" }, { key: "tanggal", label: "Tanggal Beli" },
        { key: "harga", label: "Harga Beli", numeric: true }, { key: "umur", label: "Umur (tahun)", numeric: true },
      ],
      rows: ast.map((r) => ({
        nama: r.namaAset, kode: teks(r.kode), tanggal: tgl(r.tahunPembelian), harga: uang(r.hargaBeli, "IDR"), umur: r.umurEkonomisThn === null ? "" : String(r.umurEkonomisThn),
      })),
    },
    {
      key: "pindahAkun", label: "Pindah Akun", total: nPin,
      columns: [
        { key: "tanggal", label: "Tanggal" }, { key: "dari", label: "Dari Akun" }, { key: "ke", label: "Ke Akun" },
        { key: "nominal", label: "Nominal", numeric: true }, { key: "tujuan", label: "Nominal Tujuan", numeric: true },
      ],
      rows: pin.map((r) => ({
        tanggal: tgl(r.tanggal), dari: r.dariAkun, ke: r.keAkun, nominal: uang(r.nominal, r.mataUangAsal),
        tujuan: r.nominalTujuan === null ? "" : uang(r.nominalTujuan, r.mataUangTujuan),
      })),
    },
    {
      key: "liabilitas", label: "Liabilitas", total: nLia,
      columns: [
        { key: "tanggal", label: "Tanggal" }, { key: "nama", label: "Nama" }, { key: "kategori", label: "Kategori" },
        { key: "pihak", label: "Pihak Pemberi" }, { key: "nominal", label: "Nominal", numeric: true },
        { key: "terbayar", label: "Terbayar", numeric: true }, { key: "status", label: "Status" },
      ],
      rows: lia.map((r) => ({
        tanggal: tgl(r.tanggal), nama: r.nama, kategori: r.kategori, pihak: teks(r.pihakPemberi),
        nominal: uang(r.nominal, r.mataUang), terbayar: uang(r.terbayar, r.mataUang), status: r.status.replace("_", " "),
      })),
    },
  ];

  return {
    id: batch.id, filename: batch.filename, type: batch.type, status: batch.status,
    totalRows: batch.totalRows, successRows: batch.successRows, failedRows: batch.failedRows,
    createdAt: batch.createdAt.toISOString(),
    errors: normalisasiGalat(batch.errorDetails),
    sections: semua.filter((s) => s.total > 0),
  };
}

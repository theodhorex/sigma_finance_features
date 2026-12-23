// Lini bisnis (buku). Pilihan ada di alamat halaman (?company=...); tanpa parameter = lini utama.
// "all" = gabungan semua lini (penjumlahan, bukan baris di tabel). "belum" = penampung teknis transaksi yang lininya belum diputuskan.
// Daftar lini SELALU dibaca dari database: tidak ada nama atau id lini yang tertulis di mesin.
import * as React from "react";
import { prisma } from "@/lib/prisma";

export const ID_ALL = "all";
export const ID_BELUM = "belum";

export type Lini = {
  id: string; kode: string; nama: string; urut: number; aktif: boolean; teknis: boolean; prefixNomor: string;
  utama: boolean; selaluDicatat: boolean; entitasPelapor: boolean; ikutAlokasi: boolean;
  fiturPpn: boolean; fiturProyek: boolean; fiturPersediaan: boolean; fiturHutang: boolean; fiturAset: boolean;
  awalanKategori: string; kataRefund: string; penampungRefund: boolean;
};

const memo = <R,>(f: () => Promise<R>): (() => Promise<R>) => (typeof React.cache === "function" ? React.cache(f) : f);

type Tx = { company: { findMany: (a: { orderBy: { urut: "asc" } }) => Promise<(Lini & Record<string, unknown>)[]> } };
export async function muatLini(tx: unknown = prisma): Promise<Lini[]> {
  return (tx as Tx).company.findMany({ orderBy: { urut: "asc" } });
}

const semuaBaris = memo(() => muatLini(prisma));
/** Lini nyata (tanpa penampung teknis), urut sesuai Pengaturan. */
export const daftarCompany = memo(async (): Promise<Lini[]> => (await semuaBaris()).filter((c) => !c.teknis));
export const liniAktif = async () => (await daftarCompany()).filter((c) => c.aktif);

export function pilihUtama(d: Lini[]): Lini | undefined {
  return d.find((c) => c.utama && !c.teknis) ?? d.find((c) => !c.teknis && c.aktif);
}

/** Lini utama. Pemasangan kosong (belum disiapkan) melempar galat yang mengarahkan ke Panduan Pemasangan. */
export async function liniUtama(): Promise<Lini> {
  const u = pilihUtama(await semuaBaris());
  if (!u) throw new Error("Belum ada lini bisnis. Jalankan Panduan Pemasangan (/pasang) dulu.");
  return u;
}
export const idUtama = async () => (await liniUtama()).id;

export type CompanyDipilih = { id: string; nama: string; semua: boolean; utama: boolean; info?: Lini };

/** Terjemahkan nilai ?company= menjadi lini yang valid. Nilai asing/nonaktif jatuh ke lini utama. */
export async function resolveCompany(nilai: string | string[] | null | undefined): Promise<CompanyDipilih> {
  const v = Array.isArray(nilai) ? nilai[0] : nilai;
  if (v === ID_ALL) return { id: ID_ALL, nama: "Gabungan", semua: true, utama: false };
  const c = (await liniAktif()).find((x) => x.id === v) ?? (await liniUtama());
  return { id: c.id, nama: c.nama, semua: false, utama: c.utama, info: c };
}

/** Saringan jurnal untuk Prisma: "all" = tanpa saringan (termasuk penampung), selain itu lini itu saja. */
export const saringJurnal = (companyId: string) => (companyId === ID_ALL ? {} : { companyId });

type TxKunci = { periodeCompany: { findMany: typeof prisma.periodeCompany.findMany } };
/** Lini yang bulan ini terkunci. */
export async function liniTerkunci(bulan: string, tx: TxKunci = prisma): Promise<Set<string>> {
  return new Set((await tx.periodeCompany.findMany({ where: { bulan, status: "TERKUNCI" } })).map((r) => r.companyId));
}
/** Bulan pertama yang terkunci untuk lini itu di antara `bulan`, atau null. */
export async function bulanTerkunciLini(companyId: string, ...bulan: string[]): Promise<string | null> {
  return (await prisma.periodeCompany.findFirst({ where: { companyId, bulan: { in: [...new Set(bulan)] }, status: "TERKUNCI" }, orderBy: { bulan: "asc" } }))?.bulan ?? null;
}

// Perhitungan berat yang dipakai beberapa komponen dalam SATU halaman (Cek Akhir Bulan dan Catatan sama-sama membutuhkan
// ringkasan proyek dan dana): dihitung sekali per permintaan lewat React cache. Hanya untuk tampilan (halaman server);
// hitung ulang jurnal tetap memakai fungsi aslinya di lib/mesin.ts.
import * as React from "react";
import { prisma } from "@/lib/prisma";
import { muatKonteks } from "@/lib/aturan";
import { hitungDana, hitungProyek } from "@/lib/jurnal";

const memo = <A extends unknown[], R>(f: (...a: A) => Promise<R>): ((...a: A) => Promise<R>) => (typeof React.cache === "function" ? React.cache(f) : f);

export const konteks = memo(() => muatKonteks(prisma));
export const proyekBulan = memo(async (bulan: string) => hitungProyek(prisma, await konteks(), bulan));
export const danaBulan = memo(async (bulan: string) => hitungDana(prisma, await konteks(), bulan));

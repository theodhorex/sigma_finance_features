import { prisma } from "@/lib/prisma";
import { BULAN_PENCATATAN, bulanDariTanggal, bulanValid } from "@/lib/periode";

/** Bulan dari alamat halaman; bila kosong: bulan transaksi terakhir, lalu bulan pencatatan terakhir sampai hari ini. */
export async function bulanDipilih(nilai: string | string[] | undefined): Promise<string> {
  const dipilih = bulanValid(typeof nilai === "string" ? nilai : undefined);
  if (dipilih) return dipilih;
  const terakhir = (await prisma.transaksi.aggregate({ _max: { tanggal: true } }))._max.tanggal;
  const sekarang = new Date().toISOString().slice(0, 7);
  return terakhir ? bulanDariTanggal(terakhir) : [...BULAN_PENCATATAN].reverse().find((b) => b <= sekarang) ?? BULAN_PENCATATAN[0];
}

import type { ReactNode } from "react";
import { prisma } from "@/lib/prisma";
import { liniAktif, pilihUtama } from "@/lib/company";
import { muatPeran } from "@/lib/peran";
import { PenyediaLini, type LiniUi } from "@/components/LiniContext";

async function muat(): Promise<{ daftar: LiniUi[]; utamaId: string }> {
  try {
    const [lini, P] = await Promise.all([liniAktif(), muatPeran(prisma)]);
    return {
      utamaId: pilihUtama(lini)?.id ?? "",
      daftar: lini.map((c) => ({
        id: c.id, nama: c.nama, utama: c.utama, fiturPpn: c.fiturPpn, fiturProyek: c.fiturProyek, fiturPersediaan: c.fiturPersediaan, fiturHutang: c.fiturHutang,
        akunKas: P.cari("KAS", c.id) ?? "", akunUtang: P.cari("UTANG_PINJAMAN", c.id) ?? "",
      })),
    };
  } catch (e) {
    // Database belum siap: halaman tetap tampil dan menjelaskan sendiri.
    console.error("daftar lini tidak terbaca:", e instanceof Error ? e.message : e);
    return { daftar: [], utamaId: "" };
  }
}

export default async function PenyediaLiniServer({ children }: { children: ReactNode }) {
  return <PenyediaLini nilai={await muat()}>{children}</PenyediaLini>;
}

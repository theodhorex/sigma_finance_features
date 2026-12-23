"use client";

import { createContext, useContext, type ReactNode } from "react";

export type AkunPilihan = { kode: string; nama: string };
const Konteks = createContext<AkunPilihan[]>([]);

/** Daftar akun dikirim sekali dari halaman server, dipakai semua pop up di bawahnya (tanpa mengambil ulang lewat API). */
export function AkunProvider({ akun, children }: { akun: AkunPilihan[]; children: ReactNode }) {
  return <Konteks.Provider value={akun}>{children}</Konteks.Provider>;
}
export const useAkun = () => useContext(Konteks);

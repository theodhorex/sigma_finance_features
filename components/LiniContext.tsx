"use client";

// Daftar lini bisnis dari server (app/layout.tsx), dibagikan ke semua komponen layar.
// Tidak ada nama atau id lini yang boleh ditulis di komponen: selalu baca dari sini.
import { createContext, useContext, type ReactNode } from "react";

export type LiniUi = {
  id: string; nama: string; utama: boolean;
  fiturPpn: boolean; fiturProyek: boolean; fiturPersediaan: boolean; fiturHutang: boolean;
  akunKas: string; akunUtang: string;
};
type Isi = { daftar: LiniUi[]; utamaId: string };

const Konteks = createContext<Isi>({ daftar: [], utamaId: "" });
export const PenyediaLini = ({ nilai, children }: { nilai: Isi; children: ReactNode }) => <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
export const useLini = () => useContext(Konteks);

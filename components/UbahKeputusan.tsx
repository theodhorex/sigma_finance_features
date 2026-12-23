"use client";

import { useState } from "react";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";
import PilihanReview from "@/components/PilihanReview";
import { useAkun } from "@/components/AkunContext";

type Props = {
  id: string; arah: "MASUK" | "KELUAR"; tanggal: string; uraian: string; nominal: string; rekening: string; alasanMesin: string; saranMesin?: string | null;
  keputusan: string | null; keputusanManual: string | null; akunManual: string | null; alasanManual: string | null; perluReview: boolean;
  companyId?: string | null; companyStatus?: string | null; companyManual?: string | null;
};

/** Ikon pensil di baris transaksi: membuka pop up untuk memutuskan (Input / Tidak Input), memilih akun, dan menulis alasan. */
export default function UbahKeputusan(p: Props) {
  const [buka, setBuka] = useState(false);
  const akun = useAkun();
  return (
    <>
      <button
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${p.perluReview ? "border-red-300 bg-bad-soft text-red-700 hover:border-red-500" : "border-line bg-surface text-ink-soft hover:border-brand hover:text-brand"}`}
        title="Putuskan / ubah keputusan transaksi ini" aria-label="Ubah keputusan" onClick={() => setBuka(true)}
      >
        <Ikon nama="pensil" className="h-3.5 w-3.5" />{p.perluReview ? "Putuskan" : ""}
      </button>
      {buka && (
        <Modal judul={p.perluReview ? "Putuskan transaksi" : "Ubah keputusan"} onTutup={() => setBuka(false)} lebar="max-w-md">
          <div className="mb-5">
            <div className="text-base font-bold leading-snug">{p.uraian}</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 text-sm text-ink-soft">
              <span className="font-semibold text-ink">{p.nominal}</span>
              <span>{p.arah === "MASUK" ? "Masuk" : "Keluar"} · {p.tanggal}</span>
              <span>{p.rekening}</span>
            </div>
            {p.alasanMesin && <div className="mt-2 rounded-lg bg-netral-soft px-3 py-2 text-xs text-ink-soft">Saran mesin: {p.alasanMesin}</div>}
          </div>
          <PilihanReview id={p.id} arah={p.arah} akun={akun} keputusanManual={p.keputusanManual} akunManual={p.akunManual} alasanManual={p.alasanManual} saranMesin={p.saranMesin ?? null} alasanMesin={p.alasanMesin} onSelesai={() => setBuka(false)} />
        </Modal>
      )}
    </>
  );
}

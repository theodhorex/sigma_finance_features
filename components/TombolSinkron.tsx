"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";

/**
 * Sinkron = ambil ulang data hasil impor (transaksi, faktur, aset, pengaturan terbaru), hitung ulang jurnal bulan-bulan TERBUKA yang dipilih,
 * lalu segarkan tampilan. Bulan terkunci dilewati. Prosesnya per bulan karena data besar; kemajuan ditampilkan.
 */
export default function TombolSinkron({ bulan, label, terkunci }: { bulan: { kode: string; nama: string }[]; label: string; terkunci: boolean }) {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [info, setInfo] = useState<{ teks: string; galat: boolean } | null>(null);

  async function sinkron() {
    setSibuk(true); setInfo(null);
    let jurnal = 0, selesai = 0;
    try {
      for (let i = 0; i < bulan.length; i++) {
        setInfo({ teks: `Menyinkronkan ${bulan[i].nama}${bulan.length > 1 ? ` (${i + 1}/${bulan.length})` : ""}…`, galat: false });
        const res = await fetch("/api/periode/hitung", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bulan: bulan[i].kode }) });
        const j = (await res.json().catch(() => ({}))) as { error?: string; jurnal?: number };
        if (res.status === 409) continue; // bulan terkunci: dilewati
        if (!res.ok) { setInfo({ teks: `${bulan[i].nama}: ${j.error?.split("\n")[0] ?? "gagal"}`, galat: true }); router.refresh(); return; }
        jurnal += j.jurnal ?? 0; selesai++;
      }
      setInfo({ teks: selesai ? `Tersinkron: ${selesai} bulan, ${jurnal} jurnal.` : "Tidak ada bulan terbuka untuk disinkronkan.", galat: false });
      router.refresh();
    } catch { setInfo({ teks: "Server tidak dapat dihubungi.", galat: true }); }
    finally { setSibuk(false); }
  }

  const mati = sibuk || terkunci || bulan.length === 0;
  return (
    <div className="no-print flex flex-wrap items-center gap-3">
      {info && <span role="status" className={`text-xs font-semibold ${info.galat ? "text-red-700" : "text-ink-soft"}`}>{info.teks}</span>}
      <button
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:border-brand hover:text-brand disabled:opacity-50 disabled:hover:border-line disabled:hover:text-ink"
        disabled={mati} onClick={() => void sinkron()}
        title={terkunci ? `${label} sudah dikunci. Buka kunci di bagian bawah laporan untuk menyinkronkan.` : `Ambil ulang data hasil impor dan hitung ulang jurnal: ${label}`}
      >
        <Ikon nama="sinkron" className={`h-[18px] w-[18px] ${sibuk ? "animate-spin" : ""}`} />
        Sinkron
      </button>
    </div>
  );
}

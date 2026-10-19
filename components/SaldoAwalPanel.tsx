"use client";

import { useCallback, useEffect, useState } from "react";

interface Props {
  cutoff: string; // YYYY-MM-DD, kosong = hari ini
}

type Pesan = { ok: boolean; teks: string } | null;

const rp = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;

export default function SaldoAwalPanel({ cutoff }: Props) {
  const [kasSaatIni, setKasSaatIni] = useState<{ nominal: number; cutoff: string | null } | null>(null);
  const [kasInput, setKasInput] = useState("");
  const [bulan, setBulan] = useState(""); // YYYY-MM
  const [pesanKas, setPesanKas] = useState<Pesan>(null);
  const [pesanDepresiasi, setPesanDepresiasi] = useState<Pesan>(null);
  const [busy, setBusy] = useState<"kas" | "depresiasi" | null>(null);

  const muatKas = useCallback(async () => {
    try {
      const res = await fetch("/api/saldo-awal/kas");
      if (res.ok) setKasSaatIni(await res.json());
    } catch {
      /* biarkan kosong */
    }
  }, []);

  useEffect(() => {
    let batal = false;
    fetch("/api/saldo-awal/kas")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!batal && data) setKasSaatIni(data);
      })
      .catch(() => {});
    return () => {
      batal = true;
    };
  }, []);

  async function simpanKas() {
    const nominal = Number(kasInput);
    if (kasInput.trim() === "" || !Number.isFinite(nominal)) {
      setPesanKas({ ok: false, teks: "Isi nominal berupa angka (tanpa titik/koma). Isi 0 untuk menghapus." });
      return;
    }
    setBusy("kas");
    setPesanKas(null);
    try {
      const res = await fetch("/api/saldo-awal/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nominal, ...(cutoff ? { cutoff } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan.");
      setPesanKas({ ok: true, teks: "Saldo kas awal tersimpan." });
      setKasInput("");
      await muatKas();
    } catch (e) {
      setPesanKas({ ok: false, teks: e instanceof Error ? e.message : "Gagal menyimpan." });
    } finally {
      setBusy(null);
    }
  }

  async function postDepresiasi() {
    const m = /^(\d{4})-(\d{2})$/.exec(bulan);
    if (!m) {
      setPesanDepresiasi({ ok: false, teks: "Pilih bulan terlebih dahulu." });
      return;
    }
    setBusy("depresiasi");
    setPesanDepresiasi(null);
    try {
      const res = await fetch("/api/depresiasi/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: Number(m[1]), month: Number(m[2]) - 1 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Gagal memposting.");
      setPesanDepresiasi({
        ok: true,
        teks:
          data.jurnal > 0
            ? `Penyusutan ${bulan} diposting: ${rp(data.nominal)}. Memposting ulang bulan yang sama menggantikan, tidak menggandakan.`
            : `Tidak ada penyusutan untuk ${bulan} (bulan belum melewati cutoff atau semua aset sudah habis disusutkan).`,
      });
    } catch (e) {
      setPesanDepresiasi({ ok: false, teks: e instanceof Error ? e.message : "Gagal memposting." });
    } finally {
      setBusy(null);
    }
  }

  const input = "rounded-md bg-gray-800 border border-gray-700 px-2 py-1 text-gray-200 text-xs";
  const btn =
    "rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-3 py-1 text-xs font-semibold text-white";
  const pesanClass = (p: NonNullable<Pesan>) => `text-xs mt-2 ${p.ok ? "text-emerald-400" : "text-red-400"}`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
      <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-4">
        <p className="text-sm font-semibold text-white">Saldo Kas Awal</p>
        <p className="text-xs text-gray-500 mt-0.5 mb-3">
          Dicatat sebagai Dr Kas Berjalan / Cr Modal Pemilik pada tanggal cutoff di atas.
        </p>
        <p className="text-xs text-gray-400 mb-2">
          Saat ini:{" "}
          <span className="text-gray-200">
            {kasSaatIni && kasSaatIni.nominal !== 0
              ? `${rp(kasSaatIni.nominal)} (cutoff ${String(kasSaatIni.cutoff).slice(0, 10)})`
              : "belum diisi"}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            placeholder="Nominal (IDR)"
            value={kasInput}
            onChange={(e) => setKasInput(e.target.value)}
            className={`${input} w-44`}
            aria-label="Nominal saldo kas awal"
          />
          <button type="button" onClick={simpanKas} disabled={busy !== null} className={btn}>
            {busy === "kas" ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
        {pesanKas && <p className={pesanClass(pesanKas)}>{pesanKas.teks}</p>}
      </div>

      <div className="bg-[#111823] border border-[#1e293b] rounded-xl p-4">
        <p className="text-sm font-semibold text-white">Posting Penyusutan Bulanan</p>
        <p className="text-xs text-gray-500 mt-0.5 mb-3">
          Dr Modal Pemilik / Cr Akumulasi Penyusutan. Butuh file acuan Aset sudah diunggah. Aman diulang per bulan.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={bulan}
            onChange={(e) => setBulan(e.target.value)}
            className={input}
            aria-label="Bulan penyusutan"
          />
          <button type="button" onClick={postDepresiasi} disabled={busy !== null} className={btn}>
            {busy === "depresiasi" ? "Memposting..." : "Posting"}
          </button>
        </div>
        {pesanDepresiasi && <p className={pesanClass(pesanDepresiasi)}>{pesanDepresiasi.teks}</p>}
      </div>
    </div>
  );
}

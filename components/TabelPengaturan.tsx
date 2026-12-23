"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";

export type Opsi = { nilai: string; label: string };
export type Kolom = {
  kunci: string;
  label: string;
  tipe: "teks" | "mono" | "panjang" | "pilihan" | "boolean" | "multi";
  opsi?: Opsi[];
  /** Tidak bisa diubah setelah baris dibuat (mis. kode akun). */
  tetap?: boolean;
  /** Nilai awal pada baris baru. */
  awal?: string | boolean;
  lebar?: string;
  /** Khusus "multi": teks bila tidak ada yang dicentang, dan petunjuk menurut jumlah centang [0, 1, lebih]. */
  kosong?: string;
  petunjuk?: [string, string, string];
  /** Isian hanya berlaku bila kolom lain bernilai ini; selain itu tampil "-". */
  bila?: { kunci: string; nilai: string };
};
export type Nilai = string | boolean | null;
export type BarisData = Record<string, Nilai>;

const BARU = "__baru__";
const kotak = "h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

export default function TabelPengaturan({ tabel, kunciId, kolom, baris, namaBaris, bolehTambah = true, bolehHapus = true, sebelumCari, isianTetap, peringatanHapus }: {
  peringatanHapus?: string; sebelumCari?: ReactNode; isianTetap?: BarisData; tabel: string; kunciId: "id" | "kunci"; kolom: Kolom[]; baris: BarisData[]; namaBaris: string; bolehTambah?: boolean; bolehHapus?: boolean;
}) {
  const router = useRouter();
  const [edit, setEdit] = useState<string | null>(null);
  const [draf, setDraf] = useState<BarisData>({});
  const [cari, setCari] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return baris;
    return baris.filter((b) => kolom.some((k) => String(label(k, b[k.kunci])).toLowerCase().includes(q)));
  }, [baris, cari, kolom]);

  function label(k: Kolom, v: Nilai): string {
    if (v === null || v === "" || v === undefined) return k.kosong ?? "";
    if (k.tipe === "boolean") return v ? "Ya" : "Tidak";
    if (k.tipe === "pilihan") return k.opsi?.find((o) => o.nilai === v)?.label ?? String(v);
    if (k.tipe === "multi") return String(v).split(",").filter(Boolean).map((x) => k.opsi?.find((o) => o.nilai === x)?.label ?? x).join(" + ");
    return String(v);
  }

  function mulaiBaru() {
    const awal: BarisData = {};
    for (const k of kolom) awal[k.kunci] = k.awal ?? (k.tipe === "boolean" ? false : k.tipe === "pilihan" ? (k.opsi?.[0]?.nilai ?? "") : "");
    setDraf(awal); setEdit(BARU); setGalat(null); setInfo(null);
  }
  function mulaiUbah(b: BarisData) { setDraf({ ...b }); setEdit(String(b[kunciId])); setGalat(null); setInfo(null); }
  function batal() { setEdit(null); setGalat(null); }

  async function kirim(url: string, metode: "POST" | "PATCH" | "DELETE", body?: BarisData): Promise<boolean> {
    setSibuk(true); setGalat(null);
    try {
      const res = await fetch(url, { method: metode, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify({ ...isianTetap, ...body }) : undefined });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setGalat(j.error ?? "Gagal menyimpan."); return false; }
      router.refresh();
      return true;
    } catch { setGalat("Server tidak dapat dihubungi."); return false; }
    finally { setSibuk(false); }
  }

  async function simpan() {
    const baru = edit === BARU;
    const ok = await kirim(baru ? `/api/pengaturan/${tabel}` : `/api/pengaturan/${tabel}/${encodeURIComponent(String(edit))}`, baru ? "POST" : "PATCH", draf);
    if (ok) { setEdit(null); setInfo(`${baru ? "Ditambahkan" : "Perubahan disimpan"}. Jurnal bulan yang masih terbuka mengikuti setelah klik Sinkron di Laporan Keuangan.`); }
  }

  async function hapus(b: BarisData) {
    const nama = label(kolom[0], b[kolom[0].kunci]);
    if (!confirm(`Hapus ${namaBaris} "${nama}"? ${peringatanHapus ? `${peringatanHapus} ` : ""}Tindakan ini tidak bisa dibatalkan.`)) return;
    const ok = await kirim(`/api/pengaturan/${tabel}/${encodeURIComponent(String(b[kunciId]))}`, "DELETE");
    if (ok) setInfo(`${namaBaris} "${nama}" dihapus.`);
  }

  const berlaku = (k: Kolom, data: BarisData) => !k.bila || data[k.bila.kunci] === k.bila.nilai;

  function sel(k: Kolom, b: BarisData | null) {
    if (!berlaku(k, draf)) return <span className="text-ink-soft/60">-</span>;
    const v = draf[k.kunci];
    const terkunci = k.tetap && b !== null; // baris lama: kolom tetap tidak bisa diedit
    if (terkunci) return <span className={k.tipe === "mono" ? "font-mono text-xs" : ""}>{label(k, b![k.kunci])}</span>;
    const ubah = (x: Nilai) => setDraf((d) => ({ ...d, [k.kunci]: x }));
    if (k.tipe === "boolean") return <input type="checkbox" className="h-5 w-5 cursor-pointer align-middle accent-[var(--color-brand)]" checked={v === true} onChange={(e) => ubah(e.target.checked)} aria-label={k.label} />;
    if (k.tipe === "multi") {
      const dipilih = String(v ?? "").split(",").filter(Boolean);
      const balik = (id: string, on: boolean) => ubah((k.opsi ?? []).map((o) => o.nilai).filter((x) => (x === id ? on : dipilih.includes(x))).join(","));
      return (
        <div className="space-y-1" role="group" aria-label={k.label}>
          {k.opsi?.map((o) => (
            <label key={o.nilai} className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[var(--color-brand)]" checked={dipilih.includes(o.nilai)} onChange={(e) => balik(o.nilai, e.target.checked)} />{o.label}
            </label>
          ))}
          <div className="text-[11px] text-ink-soft">{(k.petunjuk ?? ["Kosong = ikut rekening / menunggu", "Seluruhnya ke lini ini", "Dibagi (porsi tetap bila diisi, selain itu porsi pendapatan)"])[Math.min(dipilih.length, 2)]}</div>
        </div>
      );
    }
    if (k.tipe === "pilihan") return (
      <select className={`${kotak} cursor-pointer ${k.opsi?.some((o) => o.label.length > 18) ? "min-w-[12rem]" : "min-w-[6.5rem]"}`} value={String(v ?? "")} onChange={(e) => ubah(e.target.value)} aria-label={k.label}>
        {k.opsi?.map((o) => <option key={o.nilai} value={o.nilai}>{o.label}</option>)}
      </select>
    );
    if (k.tipe === "panjang") return <textarea className={`${kotak} h-auto min-h-[60px] min-w-[12rem] py-1.5`} value={String(v ?? "")} onChange={(e) => ubah(e.target.value)} aria-label={k.label} />;
    return <input className={`${kotak} min-w-[7rem] ${k.tipe === "mono" ? "font-mono text-xs" : ""}`} value={String(v ?? "")} onChange={(e) => ubah(e.target.value)} aria-label={k.label} />;
  }

  const tombolIkon = "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition-colors disabled:opacity-40";
  // Enter menyimpan, Esc membatalkan.
  function tombolPapan(e: React.KeyboardEvent) {
    if (e.key === "Escape") batal();
    else if (e.key === "Enter" && !sibuk && e.target instanceof HTMLInputElement && e.target.type === "text") { e.preventDefault(); void simpan(); }
  }
  const barisEdit = (b: BarisData | null) => (
    <tr key={b ? String(b[kunciId]) : BARU} onKeyDown={tombolPapan} className="border-b border-brand/30 bg-brand-soft/40 [&>td]:align-middle">
      {kolom.map((k) => <td key={k.kunci}>{sel(k, b)}</td>)}
      <td className="sticky right-0 whitespace-nowrap bg-brand-soft text-right">
        <span className="inline-flex gap-2"><TombolSimpan judul="Simpan (Enter)" disabled={sibuk} onClick={() => void simpan()} />
        <TombolBatal judul="Batal (Esc)" disabled={sibuk} onClick={batal} /></span>
      </td>
    </tr>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          {sebelumCari}
          <input className="w-full max-w-xs rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand" placeholder={`Cari ${namaBaris}…`} value={cari} onChange={(e) => setCari(e.target.value)} />
        </div>
        {bolehTambah && (
          <button className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50" disabled={sibuk || edit !== null} onClick={mulaiBaru}>
            <Ikon nama="tambah" className="h-4 w-4" /> Tambah {namaBaris}
          </button>
        )}
      </div>

      {galat && <div role="alert" className="mb-3 rounded-lg bg-bad-soft px-4 py-2.5 text-sm text-red-700">{galat}</div>}
      {info && !galat && <div className="mb-3 rounded-lg bg-good-soft px-4 py-2.5 text-sm text-emerald-800">{info}</div>}

      <div className="overflow-x-auto">
        <table className="tabel-rapi w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
              {kolom.map((k) => <th key={k.kunci} style={k.lebar ? { width: k.lebar } : undefined}>{k.label}</th>)}
              <th className="sticky right-0 w-[1%] text-right">Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {edit === BARU && barisEdit(null)}
            {tampil.map((b) => {
              const id = String(b[kunciId]);
              if (edit === id) return barisEdit(b);
              return (
                <tr key={id} className="border-b border-line/60">
                  {kolom.map((k) => (
                    <td key={k.kunci} className={k.tipe === "mono" ? "font-mono text-xs" : ""}>
                      {k.tipe === "boolean"
                        ? <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${b[k.kunci] ? "bg-good-soft text-emerald-700" : "bg-netral-soft text-ink-soft"}`}>{label(k, b[k.kunci])}</span>
                        : (berlaku(k, b) && label(k, b[k.kunci])) || <span className="text-ink-soft/60">-</span>}
                    </td>
                  ))}
                  <td className="sticky right-0 whitespace-nowrap bg-surface text-right">
                    <button className={`${tombolIkon} mr-2 hover:border-brand hover:text-brand`} title="Ubah" aria-label={`Ubah ${namaBaris}`} disabled={sibuk || edit !== null} onClick={() => mulaiUbah(b)}>
                      <Ikon nama="pensil" className="h-4 w-4" />
                    </button>
                    {bolehHapus && (
                      <button className={`${tombolIkon} hover:border-red-400 hover:text-red-600`} title="Hapus" aria-label={`Hapus ${namaBaris}`} disabled={sibuk || edit !== null} onClick={() => void hapus(b)}>
                        <Ikon nama="sampah" className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {tampil.length === 0 && edit !== BARU && <p className="py-6 text-center text-sm text-ink-soft">Tidak ada data yang cocok.</p>}
      </div>
      <p className="mt-3 text-xs text-ink-soft">{tampil.length} dari {baris.length} {namaBaris}.</p>
    </div>
  );
}

"use client";

import { TombolSimpan, TombolBatal } from "@/components/ui/TombolSimpanBatal";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Ikon from "@/components/ui/Ikon";
import Modal from "@/components/ui/Modal";
import { useLini } from "@/components/LiniContext";
import { angkaInput, parseAngka } from "@/lib/format";
import { labelBulan } from "@/lib/periode";

type Props = {
  jenis: "KELUARAN" | "MASUKAN";
  proyek: { id: string; nama: string }[];
  rekening: string[];
  bulanDaftar: string[];
  bulanAwal: string;
  tarifPpn: number;
  liniAwal: string; // lini pemilik faktur; kosong = pilih di formulir (tampilan All)
};
const kol = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand";

/** Ikon + (tambah faktur) yang membuka formulir pop up. Jenis mengikuti tab yang sedang dibuka. */
export default function TambahFaktur({ jenis, proyek, rekening, bulanDaftar, bulanAwal, tarifPpn, liniAwal }: Props) {
  const router = useRouter();
  const keluaran = jenis === "KELUARAN";
  const { daftar, utamaId } = useLini();
  const kosong = { nomor: "", tanggal: "", masaPajak: bulanAwal, pihak: "", proyekId: "", dpp: "", ppn: "", kode: "04", dibayarDari: "", companyId: liniAwal || utamaId };
  const [buka, setBuka] = useState(false);
  const [f, setF] = useState(kosong);
  const [ppnDiubah, setPpnDiubah] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [berkas, setBerkas] = useState<File | null>(null);

  const set = (k: keyof typeof kosong, v: string) => setF((x) => ({ ...x, [k]: v }));
  function ubahDpp(v: string) {
    setF((x) => {
      const n = parseAngka(v);
      return { ...x, dpp: v, ppn: !ppnDiubah && Number.isFinite(n) ? angkaInput(Math.round(n * tarifPpn)) : x.ppn };
    });
  }
  function tutup() { setBuka(false); setGalat(null); }
  function bukaForm() { setF({ ...kosong, masaPajak: bulanAwal, companyId: liniAwal || utamaId }); setBerkas(null); setPpnDiubah(false); setGalat(null); setBuka(true); }

  async function simpan() {
    setGalat(null);
    if (berkas && berkas.size > 10 * 1024 * 1024) { setGalat("Dokumen terlalu besar (maksimal 10 MB)."); return; }
    setSibuk(true);
    try {
      const res = await fetch("/api/faktur", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, jenis }) });
      const j = (await res.json().catch(() => ({}))) as { error?: string; id?: string };
      if (!res.ok) { setGalat(j.error ?? "Gagal menyimpan."); return; }
      // Dokumen (opsional) diunggah setelah faktur tersimpan; bila gagal, faktur tetap ada dan dokumen bisa diunggah dari tabel.
      if (berkas && j.id) {
        const fd = new FormData(); fd.append("berkas", berkas);
        const up = await fetch(`/api/faktur/${j.id}/berkas`, { method: "POST", body: fd });
        if (!up.ok) alert(`Faktur tersimpan, tetapi dokumennya gagal diunggah: ${((await up.json().catch(() => ({}))) as { error?: string }).error ?? "kesalahan tidak dikenal"}\nUnggah ulang dari tabel faktur.`);
      }
      router.refresh();
      tutup();
    } catch { setGalat("Server tidak dapat dihubungi."); }
    finally { setSibuk(false); }
  }

  const nama = keluaran ? "faktur keluaran" : "faktur masukan";
  const milik = daftar.find((c) => c.id === f.companyId);
  const diUtama = f.companyId === utamaId;
  return (
    <>
      <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white shadow-sm hover:bg-brand-hover" title={`Tambah ${nama}`} aria-label={`Tambah ${nama}`} onClick={bukaForm}>
        <Ikon nama="tambah" className="h-5 w-5" />
      </button>
      {buka && (
        <Modal judul={`Tambah ${nama}`} onTutup={tutup}>
          <div className="grid gap-4 sm:grid-cols-2">
            {!liniAwal && (
              <label className="text-sm font-semibold sm:col-span-2">Lini usaha pemilik faktur
                <select className={`${kol} mt-1.5 font-normal`} value={f.companyId} onChange={(e) => set("companyId", e.target.value)}>
                  {daftar.filter((c) => c.fiturPpn).map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
                </select>
              </label>
            )}
            <label className="text-sm font-semibold">Nomor faktur
              <input className={`${kol} mt-1.5 font-normal`} value={f.nomor} autoFocus onChange={(e) => set("nomor", e.target.value)} />
            </label>
            <label className="text-sm font-semibold">Tanggal faktur
              <input className={`${kol} mt-1.5 font-normal`} type="date" value={f.tanggal} onChange={(e) => set("tanggal", e.target.value)} />
            </label>
            <label className="text-sm font-semibold">Masa pajak
              <select className={`${kol} mt-1.5 font-normal`} value={f.masaPajak} onChange={(e) => set("masaPajak", e.target.value)}>
                {bulanDaftar.map((b) => <option key={b} value={b}>{labelBulan(b)}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">{keluaran ? "Nama pembeli" : "Nama pemasok"}
              <input className={`${kol} mt-1.5 font-normal`} value={f.pihak} onChange={(e) => set("pihak", e.target.value)} />
            </label>
            {keluaran ? (
              diUtama && milik?.fiturProyek ? (
                <label className="text-sm font-semibold">Proyek
                  <select className={`${kol} mt-1.5 font-normal`} value={f.proyekId} onChange={(e) => set("proyekId", e.target.value)}>
                    <option value="">(tanpa proyek)</option>{proyek.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}
                  </select>
                </label>
              ) : <p className="self-end rounded-lg bg-netral-soft px-3 py-2 text-xs text-ink-soft">Faktur lini ini tidak dikaitkan ke proyek (proyek hanya dibukukan pada lini utama).</p>
            ) : (
              <label className="text-sm font-semibold">Dibayar dari rekening{!diUtama && <span className="font-normal text-ink-soft"> (opsional)</span>}
                <select className={`${kol} mt-1.5 font-normal`} value={f.dibayarDari} onChange={(e) => set("dibayarDari", e.target.value)}>
                  <option value="">(pilih rekening)</option>{rekening.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
            )}
            {keluaran && (
              <label className="text-sm font-semibold">Kode faktur
                <input className={`${kol} mt-1.5 font-normal`} value={f.kode} placeholder="04, 03, ..." onChange={(e) => set("kode", e.target.value)} />
              </label>
            )}
            <label className="text-sm font-semibold">DPP
              <input className={`${kol} mt-1.5 text-right font-normal tabular-nums`} inputMode="decimal" value={f.dpp} onChange={(e) => ubahDpp(e.target.value)} />
            </label>
            <label className="text-sm font-semibold">PPN <span className="font-normal text-ink-soft">(terisi otomatis {Math.round(tarifPpn * 1000) / 10}% dari DPP, bisa diubah)</span>
              <input className={`${kol} mt-1.5 text-right font-normal tabular-nums`} inputMode="decimal" value={f.ppn} onChange={(e) => { setPpnDiubah(true); set("ppn", e.target.value); }} />
            </label>
            <label className="text-sm font-semibold sm:col-span-2">Dokumen faktur <span className="font-normal text-ink-soft">(PDF atau gambar, maksimal 10 MB, boleh kosong)</span>
              <input className={`${kol} mt-1.5 font-normal file:mr-3 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:text-xs file:font-semibold file:text-brand`} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => setBerkas(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          {galat && <div role="alert" className="mt-4 rounded-lg bg-bad-soft px-3 py-2 text-sm text-red-700">{galat}</div>}
          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="text-xs text-ink-soft">Setelah menyimpan, klik Sinkron di Laporan Keuangan agar PPN bulan terkait ikut terhitung.</span>
            <div className="flex gap-2">
              <TombolBatal onClick={tutup} />
              <TombolSimpan judul="Simpan faktur" disabled={sibuk} onClick={() => void simpan()} />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

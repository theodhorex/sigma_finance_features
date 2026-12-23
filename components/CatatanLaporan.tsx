import { dataCatatan, type BarisCatatan, type TabelCatatan } from "@/lib/catatan";
import { rupiah } from "@/lib/format";
import TeksCatatan from "@/components/TeksCatatan";
import CatatanTambahan from "@/components/CatatanTambahan";
import { JudulDokumen } from "@/components/ui/Dokumen";
import { periodeTeks } from "@/lib/periode";

function Tabel({ t }: { t: TabelCatatan }) {
  const baris = t.baris.filter((b: BarisCatatan) => !(b.o?.includes("o") && Math.abs(b.nilai) < 0.005));
  return (
    <div className="mb-3">
      {t.teks && <p className="mb-1 text-xs">{t.teks}</p>}
      <table className="tabel-dokumen text-xs">
        {t.tigaKolom && <thead><tr><th>Proyek</th><th className="tengah">Tanggal selesai</th><th className="num">Rp</th></tr></thead>}
        <tbody>
          {baris.map((b, i) => {
            const tebal = b.o?.includes("t") || b.o?.includes("g");
            return (
              <tr key={i} className={tebal ? "sub" : ""}>
                <td className="!pl-2">{b.uraian}</td>
                {t.tigaKolom && <td className="tengah">{b.c2 ?? ""}</td>}
                <td className={`num ${b.o?.includes("g") ? "garis" : ""}`}>{rupiah(b.nilai)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Catatan atas Laporan Keuangan (Catatan 1-10), dihitung dari jurnal. Dipakai Laporan Keuangan dan cetak/PDF.
 * `editable` (hanya Laporan Keuangan): paragraf teks bisa diubah untuk bulan ini saja, dan bisa menambah catatan sendiri. Angka/tabel tidak bisa diubah.
 */
export default async function CatatanLaporan({ bulan, companyId, editable = false }: { bulan: string; companyId: string; editable?: boolean }) {
  const d = await dataCatatan(bulan, companyId);
  const bisa = editable && !d.terkunci;
  // Teks biasa untuk PDF/cetak; paragraf yang bisa diubah di Laporan Keuangan.
  const T = (kunci: string, teks: string) => (bisa ? <TeksCatatan bulan={bulan} companyId={companyId} kunci={kunci} teks={teks} diubah={d.diubah.includes(kunci)} /> : teks);
  return (
    <section className="break-before-page space-y-4">
      <JudulDokumen entitas={d.entitas} judul="CATATAN ATAS LAPORAN KEUANGAN" periode={`Periode ${periodeTeks(bulan)}`} />
      {editable && (
        <p className="no-print rounded-lg bg-netral-soft px-3 py-2 text-xs text-ink-soft">
          {d.terkunci
            ? "Laporan bulan ini sudah dikunci, jadi teks catatan tidak bisa diubah. Buka kunci di bagian bawah laporan bila perlu."
            : "Klik ikon pensil di samping paragraf untuk menulis ulang teksnya. Perubahan hanya berlaku untuk bulan ini; bulan lain tetap teks bawaan. Angka dan tabel selalu otomatis dari jurnal."}
        </p>
      )}

      <div>
        <h3 className="mb-1 text-sm font-bold">1. Informasi Umum</h3>
        <p className="mb-2 text-xs">{T("umum.pembuka", d.umum.pembuka)}</p>
        {d.pertama ? (
          <>
            <ul className="mb-2 list-disc space-y-1 pl-5 text-xs">
              {([["umum.tahap_awal", d.umum.tahapAwal], ["umum.awal_operasional", d.umum.awalOperasional], ["umum.saldo_awal", d.umum.saldoAwal]] as const).filter(([, t]) => t).map(([k, t]) => <li key={k}>{T(k, t)}</li>)}
            </ul>
            {d.awal.length > 2 && <><p className="mb-1 text-xs font-bold">Susunan saldo awal {d.awalTeks}</p><Tabel t={{ baris: d.awal }} /></>}
            {d.asalKas && <><p className="mb-1 text-xs font-bold">Asal saldo Kas dan Bank {d.awalTeks}</p><p className="mb-2 text-xs">{T("umum.asal_kas", d.asalKas)}</p></>}
            {d.umum.tambahanModal && <><p className="mb-1 text-xs font-bold">Tambahan modal disetor / kontribusi pemilik</p><p className="mb-2 text-xs">{T("umum.tambahan_modal", d.umum.tambahanModal)}</p></>}
          </>
        ) : (
          <p className="text-xs">{T("umum.lanjutan", d.umum.lanjutan)}</p>
        )}
      </div>

      <div>
        <h3 className="mb-1 text-sm font-bold">2. Kebijakan Akuntansi</h3>
        <ol className="list-decimal space-y-1 pl-5 text-xs">{d.kebijakan.map((k) => <li key={k.kunci}>{k.judul && <b>{k.judul}. </b>}{T(k.kunci, k.teks)}</li>)}</ol>
      </div>

      {d.catatan.map((c) => (
        <div key={c.nomor} className="break-inside-avoid">
          <h3 className="mb-1 text-sm font-bold">{c.nomor}. {c.judul}</h3>
          {c.tabel.map((t, i) => <Tabel key={i} t={t} />)}
          {c.teks.map((x, i) => <p key={i} className="text-xs">{T(`c${c.nomor}.${i}`, x)}</p>)}
        </div>
      ))}

      <CatatanTambahan bulan={bulan} companyId={companyId} daftar={d.tambahan} bisaEdit={bisa} />
    </section>
  );
}

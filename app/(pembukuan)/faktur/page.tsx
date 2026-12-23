import { prisma } from "@/lib/prisma";
import { resolveCompany, daftarCompany } from "@/lib/company";
import { AppShell, SectionCard, BarisKosong } from "@/components/ui/Shell";
import PilihBulan from "@/components/PilihBulan";
import TabPil from "@/components/ui/TabPil";
import TambahFaktur from "@/components/TambahFaktur";
import HapusFaktur from "@/components/HapusFaktur";
import BerkasFaktur from "@/components/BerkasFaktur";
import { BULAN_PENCATATAN, bulanValid, formatTanggalId, labelBulan } from "@/lib/periode";
import { rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

// Dua tab: Faktur Keluaran dan Faktur Masukan. Bawaannya menampilkan semua faktur di semua bulan (sampai saat ini);
// dropdown bulan menyaring menurut masa pajak. Tambah faktur lewat ikon + (pop up).
export default async function HalamanFaktur({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const jenis: "keluaran" | "masukan" = p.jenis === "masukan" ? "masukan" : "keluaran";
  const company = await resolveCompany(p.company);
  const bulan = bulanValid(typeof p.bulan === "string" ? p.bulan : undefined); // null = semua bulan
  const namaLini = new Map((await daftarCompany()).map((c) => [c.id, c.nama]));
  const [faktur, proyek, rekening, ppnKet] = await Promise.all([
    prisma.faktur.findMany({ where: { ...(bulan ? { masaPajak: bulan } : {}), ...(company.semua ? {} : { companyId: company.id }) }, include: { proyek: true }, orderBy: [{ masaPajak: "asc" }, { tanggal: "asc" }, { nomor: "asc" }] }),
    prisma.proyek.findMany({ orderBy: { nomor: "asc" }, select: { id: true, nama: true } }),
    prisma.rekening.findMany({ select: { nama: true }, orderBy: { nama: "asc" } }),
    prisma.ketetapan.findUnique({ where: { kunci: "ppn_efektif" } }),
  ]);
  const keluaranSemua = faktur.filter((f) => f.jenis === "KELUARAN");
  const masukanSemua = faktur.filter((f) => f.jenis === "MASUKAN");
  const jmlPpn = (x: typeof faktur) => x.reduce((t, f) => t + Number(f.ppn), 0);
  const ppnKeluaran = jmlPpn(keluaranSemua.filter((f) => !(f.kode ?? "").startsWith("03"))); // kode 03: PPN dipungut pembeli
  const ppnMasukan = jmlPpn(masukanSemua);
  const neto = ppnKeluaran - ppnMasukan;
  const aktifKeluaran = jenis === "keluaran";
  const daftar = aktifKeluaran ? keluaranSemua : masukanSemua;
  const cakupan = bulan ? labelBulan(bulan) : "semua bulan";
  const sekarang = new Date().toISOString().slice(0, 7);
  const bulanTambah = bulan ?? [...BULAN_PENCATATAN].reverse().find((b) => b <= sekarang) ?? BULAN_PENCATATAN[0]; // bawaan form: bulan terpilih, atau bulan berjalan

  const href = (j: string) => `/faktur?${new URLSearchParams({ jenis: j, ...(bulan ? { bulan } : {}), ...(company.utama ? {} : { company: company.id }) }).toString()}`;
  return (
    <AppShell aktif="faktur" judul="Faktur Pajak" subjudul={`${company.nama}: PPN keluaran, PPN masukan, dan PPN neto menurut masa pajak (${cakupan})`}>
      <TabPil
        aktif={jenis}
        item={[
          { id: "keluaran", label: `Faktur Keluaran (${keluaranSemua.length})`, href: href("keluaran"), ikon: "faktur" },
          { id: "masukan", label: `Faktur Masukan (${masukanSemua.length})`, href: href("masukan"), ikon: "faktur" },
        ]}
      />
      <PilihBulan dasar="/faktur" bulan={bulan ?? "semua"} params={{ jenis, ...(company.utama ? {} : { company: company.id }) } as Record<string, string>} khusus={[{ nilai: "semua", label: "Semua bulan" }]} />

      <div className="space-y-6">
        <SectionCard judul={`PPN ${cakupan}`} ikon="faktur">
          <p className="text-sm">PPN keluaran <b>{rupiah(ppnKeluaran)}</b> − PPN masukan <b>{rupiah(ppnMasukan)}</b> = <b>{neto >= 0 ? "kurang bayar" : "lebih bayar"} {rupiah(Math.abs(neto))}</b> <span className="text-ink-soft">(kode 03 tidak dihitung: PPN dipungut pembeli)</span></p>
        </SectionCard>

        <SectionCard
          judul={`${aktifKeluaran ? "Faktur keluaran" : "Faktur masukan"}: ${daftar.length}`}
          ikon="faktur"
          aksi={<TambahFaktur key={`${jenis}-${company.id}`} liniAwal={company.semua ? "" : company.id} jenis={aktifKeluaran ? "KELUARAN" : "MASUKAN"} proyek={proyek} rekening={rekening.map((r) => r.nama)} bulanDaftar={BULAN_PENCATATAN} bulanAwal={bulanTambah} tarifPpn={Number(ppnKet?.nilai ?? 0.11)} />}
        >
          {daftar.length === 0 ? <BarisKosong pesan={`Belum ada ${aktifKeluaran ? "faktur keluaran" : "faktur masukan"} (${cakupan}). Klik ikon + untuk menambah.`} /> : (
            <div className="overflow-x-auto">
              <table className="tabel-rapi w-full min-w-[1150px] text-sm">
                <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
                  {company.semua && <th>Lini</th>}<th>Nomor</th><th>Tanggal</th><th>Masa pajak</th><th>{aktifKeluaran ? "Pembeli" : "Pemasok"}</th><th>{aktifKeluaran ? "Proyek" : "Dibayar dari"}</th>
                  <th className="text-right">DPP</th><th className="text-right">PPN</th><th>Kode</th><th>Dokumen</th><th className="w-[1%]"></th>
                </tr></thead>
                <tbody>
                  {daftar.map((f) => (
                    <tr key={f.id} className="border-b border-line/60">
                      {company.semua && <td className="text-xs">{namaLini.get(f.companyId) ?? f.companyId}</td>}
                      <td className="text-xs">{f.nomor}</td>
                      <td className="whitespace-nowrap tabular-nums">{formatTanggalId(f.tanggal)}</td>
                      <td className="whitespace-nowrap">{labelBulan(f.masaPajak)}</td>
                      <td className="max-w-[240px]">{f.pihak}</td>
                      <td className="max-w-[240px] text-xs">{aktifKeluaran ? f.proyek?.nama ?? f.catatan?.replace("proyek:", "") ?? "-" : f.dibayarDari}</td>
                      <td className="text-right tabular-nums">{rupiah(Number(f.dpp))}</td>
                      <td className="text-right tabular-nums">{rupiah(Number(f.ppn))}</td>
                      <td>{f.kode ?? ""}</td>
                      <td><BerkasFaktur id={f.id} nama={f.berkasNama} ukuran={f.berkasUkuran} /></td>
                      <td className="text-right"><HapusFaktur id={f.id} nomor={f.nomor} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </AppShell>
  );
}

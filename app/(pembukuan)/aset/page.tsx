import { prisma } from "@/lib/prisma";
import { resolveCompany, daftarCompany, liniUtama } from "@/lib/company";
import { muatPeran } from "@/lib/peran";
import { hariSebelum } from "@/lib/periode";
import { AppShell, SectionCard, StatTile } from "@/components/ui/Shell";
import PilihBulan from "@/components/PilihBulan";
import TabelAset, { type BarisAset } from "@/components/TabelAset";
import { BULAN_PENCATATAN, bulanValid, labelBulan, tanggalPendek } from "@/lib/periode";
import { hitungSusut } from "@/lib/aset";
import { rpBulat, rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

// Daftar aset tetap dengan penyusutan garis lurus. Dropdown bulan menentukan "akumulasi penyusutan s.d. akhir bulan" dan nilai buku.
export default async function HalamanAset({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const company = await resolveCompany(p.company);
  const utama = await liniUtama();
  const namaLini = new Map((await daftarCompany()).map((c) => [c.id, c.nama]));
  const nm = (id: string) => namaLini.get(id) ?? id;
  const kategoriAset = await prisma.kategoriAset.findMany({ where: { aktif: true }, orderBy: { urut: "asc" } });
  const P = await muatPeran(prisma);
  const akunAkum = P.cari("AKUM_SUSUT", utama.id) ?? "";
  const opsiLini = (await daftarCompany()).filter((c) => c.aktif && !c.teknis && c.fiturAset).map((c) => ({ id: c.id, nama: c.nama, akunKas: P.cari("KAS", c.id) ?? "" }));
  const lingkup = company.semua ? {} : { companyId: company.id };
  const [aset, jurnal, saldoAkum] = await Promise.all([
    prisma.aset.findMany({ where: company.semua ? {} : { OR: [{ companyId: company.id }, { porsi: { some: { companyId: company.id } } }] }, include: { porsi: true }, orderBy: [{ tanggalPerolehan: "asc" }, { nama: "asc" }] }),
    prisma.jurnal.groupBy({ by: ["periode"], where: { ...lingkup, sumber: { not: "SALDO_AWAL" } } }),
    prisma.saldoAwalCompany.findFirst({ where: { companyId: utama.id, akunKode: akunAkum }, orderBy: { bulan: "asc" } }),
  ]);
  const bulanAda = BULAN_PENCATATAN.filter((b) => jurnal.some((x) => x.periode === b));
  const bulan = bulanValid(typeof p.bulan === "string" ? p.bulan : undefined) ?? bulanAda[bulanAda.length - 1] ?? BULAN_PENCATATAN[0];

  const perolehan = await prisma.koreksi.findMany({ where: { alasan: { contains: "[aset:" } }, include: { baris: true } });
  const lawan = new Map(perolehan.map((k) => [/\[aset:([^\]]+)\]/.exec(k.alasan)?.[1], k.baris.find((b) => Number(b.kredit) > 0)?.akunKode ?? ""]));
  const baris: BarisAset[] = aset.map((a) => {
    const harga = Number(a.harga), residu = Number(a.nilaiResidu);
    const s = hitungSusut({ tanggal: a.tanggalPerolehan, harga, umur: a.umurBulan, residu, otomatis: a.sumber === "OTOMATIS", metode: a.metode }, bulan);
    return {
      id: a.id, companyId: a.companyId, akunLawan: lawan.get(a.id) ?? "", nama: a.nama,
      lini: a.porsi.length > 1 ? a.porsi.map((x) => `${nm(x.companyId)} ${Number(x.persen).toFixed(2).replace(/\.?0+$/, "")}%`).join(" + ") : company.semua ? nm(a.companyId) : undefined, kode: a.kode ?? "", kategori: a.kategori ?? "", lokasi: a.lokasi ?? "", catatan: a.catatan ?? "",
      tanggal: a.tanggalPerolehan.toISOString().slice(0, 10), tanggalTeks: tanggalPendek(a.tanggalPerolehan), tanggalMs: a.tanggalPerolehan.getTime(),
      harga, umur: a.umurBulan, residu, otomatis: a.sumber === "OTOMATIS", metode: a.metode,
      perBulan: s.perBulan, akumulasi: s.akumulasi, nilaiBuku: s.nilaiBuku, status: s.status,
    };
  });
  const jml = (f: (b: BarisAset) => number) => baris.reduce((t, b) => t + f(b), 0);

  // Pemeriksaan: total akumulasi penyusutan tabel ini sampai sebelum bulan mulai harus sama dengan saldo awal akun akumulasi penyusutan.
  const sebelum = saldoAkum ? hariSebelum(saldoAkum.bulan).toISOString().slice(0, 7) : "";
  const labelSebelum = sebelum ? labelBulan(sebelum) : "";
  const akumMei = aset.filter((a) => a.companyId === utama.id && !lawan.has(a.id)).reduce((t, a) => t + hitungSusut({ tanggal: a.tanggalPerolehan, harga: Number(a.harga), umur: a.umurBulan, residu: Number(a.nilaiResidu), otomatis: a.sumber === "OTOMATIS", metode: a.metode }, sebelum || "1900-01").akumulasi, 0);
  const saldoAwalAkum = saldoAkum ? Math.abs(Number(saldoAkum.saldo)) : null;
  const selisih = saldoAwalAkum === null ? null : akumMei - saldoAwalAkum;

  return (
    <AppShell aktif="aset" judul="Daftar Aset" subjudul={`Aset tetap ${company.nama} dan penyusutannya, posisi akhir ${labelBulan(bulan)}`}>
      <PilihBulan dasar="/aset" bulan={bulan} params={company.utama ? {} : { company: company.id }} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile judul="Jumlah aset" nilai={String(baris.length)} nada="biru" ukuran="sedang" catatan={`${baris.filter((b) => b.status === "AKTIF").length} masih disusutkan`} />
        <StatTile judul="Harga perolehan" nilai={rpBulat(jml((b) => b.harga))} nada="netral" ukuran="sedang" />
        <StatTile judul="Penyusutan per bulan" nilai={rpBulat(jml((b) => (b.status === "AKTIF" ? b.perBulan : 0)))} nada="netral" ukuran="sedang" catatan={`aset aktif, ${labelBulan(bulan)}`} />
        <StatTile judul="Nilai buku" nilai={rpBulat(jml((b) => b.nilaiBuku))} nada="hijau" ukuran="sedang" catatan={`akumulasi ${rpBulat(jml((b) => b.akumulasi))}`} />
      </div>
      <SectionCard judul={`Daftar aset (${baris.length})`} ikon="aset">
        <TabelAset key={company.id} lini={opsiLini} liniAwal={company.semua ? "" : company.id} baris={baris} kategori={kategoriAset.map((k) => ({ nama: k.nama, umurBulan: k.umurBulan, metode: k.metode }))} />
        <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-ink-soft">
          <p>
            <b>Garis lurus (bawaan):</b> penyusutan per bulan = (harga − nilai residu) ÷ umur (bulan). Aset awal disusutkan mulai <b>bulan pembelian</b>, aset dari transaksi mulai <b>bulan setelah</b> pembelian. Saldo menurun memakai tarif ganda (2 ÷ umur) atas nilai buku; tanah tanpa penyusutan. Metode dan kategori diatur di Pengaturan › Pengaturan Aset. Akumulasi dan nilai buku dihitung sampai akhir bulan yang dipilih.
            Perubahan di sini ikut ke laporan setelah klik <b>Sinkron</b> di Laporan Keuangan.
          </p>
          <p>
            <b>Aset manual</b> diisi di sini (pembelian sejak {labelBulan(BULAN_PENCATATAN[0])} ikut dijurnal). <b>Aset otomatis</b> lahir dari transaksi pengeluaran di atas batas aset: nama, harga, dan tanggal mengikuti transaksi, jadi hanya umur, residu, kode, lokasi, dan catatan yang bisa diubah.
            Mengubah harga atau tanggal aset awal mengubah penyusutan, tetapi tidak mengubah saldo awal neraca.
          </p>
          {company.utama && selisih !== null && (
            <p className={Math.abs(selisih) < 1 ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>
              {Math.abs(selisih) < 1
                ? `Sesuai: akumulasi penyusutan s.d. ${labelSebelum} (${rupiah(akumMei)}) sama dengan saldo awal akun ${akunAkum}.`
                : `Selisih ${rupiah(selisih)}: akumulasi penyusutan tabel s.d. ${labelSebelum} (${rupiah(akumMei)}) berbeda dari saldo awal akun ${akunAkum} (${rupiah(saldoAwalAkum ?? 0)}).`}
            </p>
          )}
        </div>
      </SectionCard>
    </AppShell>
  );
}

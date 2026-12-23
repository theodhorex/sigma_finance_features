import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AppShell, SectionCard } from "@/components/ui/Shell";
import FormLaporan from "@/components/FormLaporan";
import { ambilPengaturanLaporan } from "@/lib/pengaturan-laporan";
import PanelImpor from "@/components/PanelImpor";
import { BAGIAN } from "@/lib/menu-pengaturan";
import SaldoAwalPanel from "@/components/SaldoAwalPanel";
import TabelKetentuan from "@/components/TabelKetentuan";
import TabelPengaturan, { type BarisData, type Kolom, type Opsi } from "@/components/TabelPengaturan";
import { ARAH, KELOMPOK, KETETAPAN_ASET, METODE_SUSUT, SALDO_NORMAL } from "@/lib/pengaturan";
import PanelAlokasi from "@/components/PanelAlokasi";
import FormTemplatCatatan from "@/components/FormTemplatCatatan";
import { TEKS_UMUM } from "@/lib/catatan";
import { daftarCompany, pilihUtama } from "@/lib/company";
import { muatPeran, PERAN, type Peran } from "@/lib/peran";
import { BULAN_MULAI, hariSebelum, labelBulan } from "@/lib/periode";
import { rupiah } from "@/lib/format";
import PilihLiniKamus from "@/components/PilihLiniKamus";
import { BULAN_PENCATATAN } from "@/lib/periode";
import PanelPengguna from "@/components/PanelPengguna";
import PanelTemplat from "@/components/PanelTemplat";
import PanelCadangan from "@/components/PanelCadangan";
import PanelTutupBuku from "@/components/PanelTutupBuku";
import { daftarTutupBuku } from "@/lib/tutup-buku";
import { penggunaSaatIni } from "@/lib/auth";

export const dynamic = "force-dynamic";

type IdBagian = "impor" | "templat" | "akun" | "company" | "rekening" | "kamus" | "saldo-company" | "kata-kunci" | "aset" | "alias" | "laporan" | "peran" | "alokasi" | "pengguna" | "tutup-buku" | "cadangan" | "hpp";

const dariDaftar = (d: readonly string[]): Opsi[] => d.map((x) => ({ nilai: x, label: x.replace(/_/g, " ") }));
const KET_REKENING = "Nama harus persis seperti di data sumber. Milik satu lini = semua transaksinya masuk buku lini itu (milik lini utama selalu dicatat). Bersama = lini ditentukan per transaksi; centang Lini pemakai. Bukan kas = akun lain, bukan dompet uang.";
const KETERANGAN = {
  akun: "Daftar akun untuk jurnal. Akun yang sudah dipakai jurnal tidak bisa dihapus (nonaktifkan saja) dan kelompoknya terkunci.",
  kamus: "Aturan utama: kategori pengeluaran / pemasukan di data sumber menentukan akun jurnal. Centang Dicatat di lini utama hanya bila lini utama menanggung kategori itu walau dibayar dari rekening lini lain; bila tidak dicentang, transaksi mengikuti pemilik rekeningnya.",
  "kata-kunci": "Seperti Kamus Kategori, tetapi dicocokkan dari nama transaksi. Dipakai hanya bila kamus tidak memberi akun pasti (kategori belum ada, Lain-lain, Penyesuaian, atau Menunggu Klasifikasi) dan kolom Project kosong. Dicatat = masuk ke akun yang dipilih; tidak dicentang = tidak dicatat. Akun pendapatan hanya mengenai uang masuk, akun beban hanya uang keluar. Pengecualian: kata kunci Hutang diperiksa lebih dulu daripada kamus dan tercatat di menu Hutang. Berlaku setelah Sinkron.",
  alias: "Nama proyek di data sumber yang berbeda dengan nama baku di Daftar Proyek.",
};
const KOSONG_LINI = "Belum ada lini bisnis. Tambahkan dulu di Pengaturan › Lini Bisnis & Rekening.";

export default async function HalamanPengaturan({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  if (p.bagian === "rekening") redirect("/pengaturan?bagian=company"); // kini satu halaman Company & Rekening
  if (p.bagian === "ketetapan") redirect("/pengaturan?bagian=laporan"); // isinya dipindah ke menu terkait
  if (p.bagian === "kata-hutang") redirect("/pengaturan?bagian=kata-kunci"); // kini satu tabel Kata Kunci
  const semuaLini = await daftarCompany();
  const liniAktif = semuaLini.filter((c) => c.aktif);
  const utamaLini = pilihUtama(semuaLini);
  const opsiLiniAktif: Opsi[] = liniAktif.map((c) => ({ nilai: c.id, label: c.nama }));
  const bagian = (BAGIAN.find((b) => b.id === p.bagian)?.id ?? "akun") as IdBagian;

  const judulBagian = BAGIAN.find((b) => b.id === bagian)?.label ?? "Pengaturan";

  // Sub-menu Impor Data: unggah atau ketik transaksi, hitung ulang/kunci periode, riwayat impor.
  if (bagian === "impor") {
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Impor Data: unggah atau ketik data, lalu sinkronkan agar Laporan Keuangan terbarui">
        <div className="space-y-6">
          <PanelImpor />
        </div>
      </AppShell>
    );
  }

  // Sub-menu Laporan Keuangan: identitas perusahaan, logo, dan penandatangan untuk keluaran Generate Report.
  if (bagian === "laporan") {
    if (!utamaLini) return <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Identitas perusahaan dan laporan"><p className="rounded-lg bg-netral-soft px-4 py-3 text-sm">{KOSONG_LINI}</p></AppShell>;
    const pilihanLini: Opsi[] = [...opsiLiniAktif, { nilai: "all", label: "Gabungan" }];
    const cid = pilihanLini.find((o) => o.nilai === p.lini)?.nilai ?? utamaLini.id;
    const [{ adaLogo, ...isi }, templat] = await Promise.all([ambilPengaturanLaporan(cid), prisma.catatanTeks.findMany({ where: { companyId: cid, bulan: "*" } })]);
    const teks = new Map(templat.map((x) => [x.kunci, x.teks]));
    const LABEL: Record<string, string> = {
      "umum.pembuka": "Kalimat pembuka (semua periode)", "umum.tahap_awal": "Tahap awal pendirian (laporan pertama)", "umum.awal_operasional": "Awal operasional (laporan pertama)",
      "umum.saldo_awal": "Penjelasan saldo awal (laporan pertama)", "umum.asal_kas": "Asal saldo kas awal (laporan pertama)", "umum.tambahan_modal": "Kontribusi pemilik (laporan pertama)",
      "umum.lanjutan": "Periode lanjutan",
    };
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Identitas perusahaan, penandatangan, dan templat Catatan atas Laporan Keuangan">
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {pilihanLini.map((o) => <Link key={o.nilai} href={`/pengaturan?bagian=laporan&lini=${o.nilai}`} className={`rounded-lg border px-4 py-1.5 text-sm font-semibold ${o.nilai === cid ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface"}`}>{o.label}</Link>)}
          </div>
          <SectionCard judul="Format Laporan Keuangan" ikon="laporan">
            <p className="mb-5 text-sm text-ink-soft">Nama perusahaan, alamat, dan logo tampil di kop; penandatangan tampil di kolom tanda tangan. Berlaku untuk laporan yang digenerate setelahnya, laporan lama di Report Archive tidak berubah.</p>
            <FormLaporan key={cid} awal={isi} adaLogo={adaLogo} company={cid} />
          </SectionCard>
          <SectionCard judul="Templat Catatan atas Laporan Keuangan" ikon="dokumen">
            <p className="mb-4 text-sm text-ink-soft">Isian otomatis: <span className="font-mono text-xs">{"{perusahaan} {bulan} {tanggal_akhir} {awal} {sebelum_awal} {saldo_kas} {kas_tunai} {saldo_bank} {dana_awal} {batas_aset} {umur_tahun}"}</span>. Kosongkan untuk memakai teks bawaan. Angka dan tabel selalu otomatis dari jurnal.</p>
            <FormTemplatCatatan key={cid} company={cid} bagian={Object.entries(TEKS_UMUM).map(([kunci, bawaan]) => ({ kunci, label: LABEL[kunci] ?? kunci, bawaan, isi: teks.get(kunci) ?? "" }))} />
          </SectionCard>
          <SectionCard judul="Pajak dan kurs (semua lini)" ikon="pengaturan">
            <p className="mb-4 text-sm text-ink-soft">Dipakai saat menghitung faktur, proyek, dan transaksi dolar. Berlaku setelah klik Sinkron untuk bulan yang masih terbuka.</p>
            <TabelKetentuan daftar={[
              { kunci: "ppn_efektif", nama: "Tarif PPN efektif", keterangan: "Ditulis desimal, contoh 0.11 untuk 11%" },
              { kunci: "kurs_usd", nama: "Kurs USD (Rp)", keterangan: "Kurs untuk transaksi dolar" },
            ]} />
          </SectionCard>
        </div>
      </AppShell>
    );
  }
  // Sub-menu Company & Rekening: daftar company dan pemetaan tiap rekening ke company pemiliknya.
  if (bagian === "company") {
    const [companies, rekening, saldoDompet, akunRek] = await Promise.all([
      prisma.company.findMany({ where: { teknis: false }, orderBy: { urut: "asc" } }),
      prisma.rekening.findMany({ orderBy: [{ pemilik: "asc" }, { nama: "asc" }] }),
      prisma.saldoAwalDompet.findMany({ orderBy: [{ rekeningId: "asc" }, { companyId: "asc" }] }),
      prisma.akun.findMany({ where: { aktif: true }, orderBy: { kode: "asc" } }),
    ]);
    const opsiAkunRek: Opsi[] = [{ nilai: "", label: "(tanpa akun)" }, ...akunRek.map((a) => ({ nilai: a.kode, label: `${a.kode} ${a.nama}` }))];
    const opsiDompet: Opsi[] = rekening.filter((r) => r.pemilik !== "AKUN_LAIN").map((r) => ({ nilai: r.id, label: r.nama }));
    const opsiMilik: Opsi[] = [...opsiLiniAktif, { nilai: "bersama", label: "Bersama" }, { nilai: "bukan-kas", label: "Bukan kas" }];
    // Semua isian lini ada di data baris agar menyimpan dari satu tabel tidak mengosongkan kolom tabel lainnya.
    const barisLini: BarisData[] = companies.map((c) => ({
      id: c.id, kode: c.kode, nama: c.nama, urut: String(c.urut), aktif: c.aktif, utama: c.utama, entitasPelapor: c.entitasPelapor, selaluDicatat: c.selaluDicatat, ikutAlokasi: c.ikutAlokasi,
      fiturPpn: c.fiturPpn, fiturProyek: c.fiturProyek, fiturPersediaan: c.fiturPersediaan, fiturHutang: c.fiturHutang, fiturAset: c.fiturAset,
      awalanKategori: c.awalanKategori, kataRefund: c.kataRefund, penampungRefund: c.penampungRefund,
    }));
    const mulaiTeks = labelBulan(hariSebelum(BULAN_MULAI).toISOString().slice(0, 7));
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Lini bisnis dan rekening: menentukan buku (Laba Rugi, Neraca) tiap transaksi dicatat">
        <div className="space-y-6">
          <SectionCard judul={`Lini bisnis (${companies.length})`} ikon="pengaturan">
            <p className="mb-4 text-sm text-ink-soft">Tiap lini punya Laba Rugi, Neraca, dan Buku Besar sendiri; pilihannya ada di pojok kanan atas, dan <b>Gabungan</b> = penjumlahan semuanya. <b>Utama</b> = lini yang memilah transaksi lebih dulu (dicentang satu saja). <b>Entitas pelapor</b> = berbadan hukum, laporannya dicetak terpisah.</p>
            <TabelPengaturan key="lini" tabel="company" kunciId="id" namaBaris="lini" bolehHapus={false}
              kolom={[
                { kunci: "kode", label: "Kode", tipe: "mono", tetap: true, lebar: "110px" },
                { kunci: "nama", label: "Nama", tipe: "teks" },
                { kunci: "urut", label: "Urutan", tipe: "teks", lebar: "90px" },
                { kunci: "utama", label: "Utama", tipe: "boolean", lebar: "80px" },
                { kunci: "entitasPelapor", label: "Entitas pelapor", tipe: "boolean", lebar: "110px" },
                { kunci: "aktif", label: "Aktif", tipe: "boolean", awal: true, lebar: "80px" },
              ]}
              baris={barisLini} />
            <h3 className="mb-1 mt-6 text-sm font-bold">Fitur per lini</h3>
            <p className="mb-3 text-sm text-ink-soft">Fitur yang dimatikan tidak dihitung untuk lini itu. Proyek (pekerjaan dalam proses dan uang muka) saat ini hanya dihitung pada lini utama.</p>
            <TabelPengaturan key="fitur" tabel="company" kunciId="id" namaBaris="lini" bolehTambah={false} bolehHapus={false}
              kolom={[
                { kunci: "nama", label: "Lini", tipe: "teks", tetap: true },
                { kunci: "fiturPpn", label: "PPN / PKP", tipe: "boolean", lebar: "100px" },
                { kunci: "fiturProyek", label: "Proyek", tipe: "boolean", lebar: "90px" },
                { kunci: "fiturPersediaan", label: "Persediaan", tipe: "boolean", lebar: "100px" },
                { kunci: "fiturHutang", label: "Hutang", tipe: "boolean", lebar: "90px" },
                { kunci: "fiturAset", label: "Aset", tipe: "boolean", lebar: "80px" },
              ]}
              baris={barisLini} />
            <h3 className="mb-1 mt-6 text-sm font-bold">Cara mengenali transaksi tiap lini</h3>
            <p className="mb-3 text-sm text-ink-soft"><b>Awalan kategori</b>: pemasukan yang kategorinya berawalan ini milik lini itu dan dicatat sebagai penjualan, mis. <span className="font-mono">[Toko]</span>. <b>Kata penanda refund</b> (dipisah koma) mencocokkan uraian atau nama rekening. <b>Penerima alokasi</b> = ikut saat transaksi bersama dibagi otomatis.</p>
            <TabelPengaturan key="kenali" tabel="company" kunciId="id" namaBaris="lini" bolehTambah={false} bolehHapus={false}
              kolom={[
                { kunci: "nama", label: "Lini", tipe: "teks", tetap: true },
                { kunci: "awalanKategori", label: "Awalan kategori", tipe: "teks", lebar: "170px" },
                { kunci: "kataRefund", label: "Kata penanda refund", tipe: "teks", lebar: "220px" },
                { kunci: "penampungRefund", label: "Penampung refund", tipe: "boolean", lebar: "120px" },
                { kunci: "ikutAlokasi", label: "Penerima alokasi", tipe: "boolean", lebar: "120px" },
                { kunci: "selaluDicatat", label: "Rekeningnya selalu dicatat (utama)", tipe: "boolean", lebar: "150px" },
              ]}
              baris={barisLini} />
          </SectionCard>
          <SectionCard judul={`Rekening (${rekening.length})`} ikon="bank">
            <p className="mb-4 text-sm text-ink-soft">{KET_REKENING}</p>
            {!utamaLini ? <p className="rounded-lg bg-netral-soft px-4 py-3 text-sm">{KOSONG_LINI}</p> : (
              <TabelPengaturan tabel="rekening" kunciId="id" namaBaris="rekening"
                kolom={[
                  { kunci: "nama", label: "Nama", tipe: "teks" },
                  { kunci: "milik", label: "Milik", tipe: "pilihan", opsi: opsiMilik, lebar: "190px" },
                  { kunci: "akunKode", label: "Akun", tipe: "pilihan", opsi: opsiAkunRek, lebar: "230px" },
                  { kunci: "lini", label: "Lini pemakai", tipe: "multi", opsi: opsiLiniAktif, lebar: "230px", kosong: "Semua lini", bila: { kunci: "milik", nilai: "bersama" }, petunjuk: ["Kosong = semua lini", "Pilih minimal dua, atau pilih lini ini di Milik", "Lini ditentukan per transaksi"] },
                  { kunci: "catatan", label: "Catatan", tipe: "teks" },
                ]}
                baris={rekening.map((r) => ({ id: r.id, nama: r.nama, milik: r.pemilik === "AKUN_LAIN" ? "bukan-kas" : r.pemilik === "UTAMA" ? utamaLini.id : r.mode === "SATU" && r.companyId ? r.companyId : "bersama", akunKode: r.akunKode ?? "", lini: r.mode === "BERSAMA" ? r.companyBoleh : "", catatan: r.catatan ?? "" }))} />
            )}
          </SectionCard>
          {opsiDompet.length > 0 && (
            <SectionCard judul={`Saldo awal dompet per lini, akhir ${mulaiTeks} (${saldoDompet.length})`} ikon="modal">
              <p className="mb-4 text-sm text-ink-soft">Saldo bank tiap dompet pada akhir bulan sebelum pembukuan dimulai, dibagi per lini pemakainya. Jumlah semua lini di satu dompet harus sama dengan saldo bank dompet itu, dan tidak boleh minus.</p>
              <TabelPengaturan tabel="saldo-dompet" kunciId="id" namaBaris="saldo awal dompet"
                kolom={[
                  { kunci: "rekeningId", label: "Dompet", tipe: "pilihan", opsi: opsiDompet, lebar: "260px" },
                  { kunci: "companyId", label: "Lini", tipe: "pilihan", opsi: opsiLiniAktif, lebar: "200px" },
                  { kunci: "saldo", label: "Saldo awal (Rp)", tipe: "teks", lebar: "170px" },
                  { kunci: "catatan", label: "Catatan", tipe: "teks" },
                ]}
                baris={saldoDompet.map((x) => ({ id: x.id, rekeningId: x.rekeningId, companyId: x.companyId, saldo: String(Number(x.saldo)), catatan: x.catatan ?? "" }))} />
            </SectionCard>
          )}
        </div>
      </AppShell>
    );
  }
  // Sub-menu HPP Persediaan: asumsi HPP (persen dari harga jual) per lini untuk barang yang belum punya HPP.
  if (bagian === "hpp") {
    const pemakai = liniAktif.filter((c) => c.fiturPersediaan && !c.teknis);
    const isi = await prisma.ketetapanLini.findMany({ where: { kunci: "persen_hpp" }, orderBy: { companyId: "asc" } });
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="HPP Persediaan: asumsi untuk barang yang belum punya HPP">
        <SectionCard judul={`Asumsi HPP per lini (${isi.length})`} ikon="aset">
          <p className="mb-4 text-sm text-ink-soft">Pilih lini, lalu isi persentase <b>dari harga jual</b>. Contoh: 60 berarti barang berharga jual Rp10.000 dianggap ber-HPP Rp6.000. Hanya dipakai bila barang belum punya HPP (dari unggahan maupun nota pembelian), dan hanya untuk tampilan serta nilai stok di Persediaan; jurnal tidak berubah. Hapus baris untuk mematikan asumsi.</p>
          {pemakai.length === 0 ? <p className="rounded-lg bg-netral-soft px-4 py-3 text-sm">Belum ada lini yang memakai Persediaan. Aktifkan di Pengaturan › Lini Bisnis &amp; Rekening.</p> : (
            <TabelPengaturan tabel="ketetapan-lini" kunciId="id" namaBaris="asumsi HPP" isianTetap={{ kunci: "persen_hpp" }}
              kolom={[
                { kunci: "companyId", label: "Lini bisnis", tipe: "pilihan", opsi: pemakai.map((c) => ({ nilai: c.id, label: c.nama })), lebar: "260px" },
                { kunci: "nilai", label: "HPP (% dari harga jual)", tipe: "teks", lebar: "220px" },
              ]}
              baris={isi.map((x) => ({ id: x.id, companyId: x.companyId, nilai: x.nilai }))} />
          )}
        </SectionCard>
      </AppShell>
    );
  }
  if (bagian === "alokasi") {
    const [aturan, koreksi, kamus] = await Promise.all([
      prisma.aturanAlokasi.findMany({ include: { porsi: { orderBy: { urut: "asc" } }, _count: { select: { kamus: true, sewa: true } } }, orderBy: { nama: "asc" } }),
      prisma.koreksi.groupBy({ by: ["aturanId"], _count: true }),
      prisma.kamusKategori.findMany({ orderBy: [{ arah: "asc" }, { nama: "asc" }], select: { nama: true, arah: true } }),
    ]);
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Alokasi: satu aturan pembagian untuk semua yang dipakai bersama">
        <div className="space-y-6">
          <SectionCard judul={`Aturan alokasi (${aturan.length})`} ikon="pengaturan">
            <p className="mb-4 text-sm text-ink-soft">Buat aturan di sini, lalu pasang pada kategori (Kamus Kategori › Semua), kontrak sewa (Aset &amp; Sewa), atau entri Jurnal Umum. Tiap lini mendapat baris jurnal sendiri dan tetap seimbang. Bila uangnya ada di rekening satu lini, bagian lini lain dicatat lewat akun Modal Pemilik.</p>
            <PanelAlokasi lini={liniAktif.map((c) => ({ id: c.id, nama: c.nama }))} bulan={BULAN_PENCATATAN} kategori={kamus}
              aturan={aturan.map((a) => ({ id: a.id, nama: a.nama, dasar: a.dasar === "PENDAPATAN" ? "PENDAPATAN" : "PERSEN", mulai: a.mulai, aktif: a.aktif, porsi: a.porsi.map((x) => ({ companyId: x.companyId, persen: Number(x.persen) })), dipakai: a._count.kamus + a._count.sewa + (koreksi.find((x) => x.aturanId === a.id)?._count ?? 0) }))} />
          </SectionCard>
        </div>
      </AppShell>
    );
  }
  if (bagian === "peran") {
    const [baris, akun, P] = await Promise.all([prisma.peranAkun.findMany({ orderBy: [{ peran: "asc" }, { companyId: "asc" }] }), prisma.akun.findMany({ where: { aktif: true }, orderBy: { kode: "asc" } }), muatPeran(prisma)]);
    const belum = (Object.keys(PERAN) as Peran[]).filter((x) => !P.cari(x));
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Peta peran akun: akun mana yang dipakai mesin untuk tiap keperluan">
        <div className="space-y-6">
          {belum.length > 0 && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">Belum ditunjuk: {belum.map((x) => PERAN[x]).join(", ")}. Hitung ulang akan berhenti bila peran yang dibutuhkan kosong.</p>}
          <SectionCard judul={`Peran akun (${baris.length})`} ikon="modal">
            <p className="mb-4 text-sm text-ink-soft">Baris <b>Semua lini</b> adalah bawaan. Tambahkan baris untuk satu lini hanya bila lini itu memakai akun berbeda (mis. kas sendiri).</p>
            <TabelPengaturan tabel="peran-akun" kunciId="id" namaBaris="peran"
              kolom={[
                { kunci: "peran", label: "Peran", tipe: "pilihan", opsi: Object.entries(PERAN).map(([nilai, label]) => ({ nilai, label })), lebar: "300px" },
                { kunci: "companyId", label: "Lini", tipe: "pilihan", opsi: [{ nilai: "", label: "Semua lini" }, ...opsiLiniAktif], lebar: "200px" },
                { kunci: "akunKode", label: "Akun", tipe: "pilihan", opsi: akun.map((a) => ({ nilai: a.kode, label: `${a.kode} ${a.nama}` })), lebar: "320px" },
              ]}
              baris={baris.map((x) => ({ id: x.id, peran: x.peran, companyId: x.companyId, akunKode: x.akunKode }))} />
          </SectionCard>
        </div>
      </AppShell>
    );
  }
  if (bagian === "templat") {
    const peta = await prisma.pemetaanKolom.findMany({ orderBy: { createdAt: "desc" } });
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Templat unggahan dan pemetaan kolom yang diingat">
        <PanelTemplat daftar={peta.map((x) => ({ id: x.id, jenis: x.jenis, nama: x.nama ?? "", kolom: Object.entries(JSON.parse(x.peta) as Record<string, string>).filter(([k]) => k !== "_arah").map(([k, v]) => `${v} → ${k}`).join(", ") }))} />
      </AppShell>
    );
  }
  if (bagian === "pengguna" || bagian === "tutup-buku" || bagian === "cadangan") {
    const akun = await penggunaSaatIni();
    if (akun?.peran !== "ADMIN") return <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Khusus admin"><p className="rounded-lg bg-netral-soft px-4 py-3 text-sm">Bagian ini hanya untuk admin.</p></AppShell>;
  }
  if (bagian === "pengguna") {
    const daftar = await prisma.pengguna.findMany({ orderBy: { username: "asc" }, select: { id: true, username: true, nama: true, peran: true, aktif: true } });
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Siapa yang boleh masuk dan apa yang boleh dilakukan">
        <SectionCard judul={`Pengguna (${daftar.length})`} ikon="review"><PanelPengguna daftar={daftar} /></SectionCard>
      </AppShell>
    );
  }
  if (bagian === "tutup-buku") {
    const { status, belumDitentukan } = await daftarTutupBuku();
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Tutup buku tahunan per lini bisnis">
        <SectionCard judul="Tutup Buku" ikon="gembok">
          <p className="mb-4 text-sm text-ink-soft">Memindahkan laba (rugi) ke saldo laba ditahan per 31 Desember. Syaratnya semua bulan tahun itu sudah dikunci untuk lini tersebut, dan tahun sebelumnya sudah ditutup.</p>
          {belumDitentukan && <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">Masih ada jurnal yang lini bisnisnya belum ditentukan. Jurnal itu tidak ikut tutup buku; tentukan lininya di Jurnal Umum sebelum menutup tahun.</p>}
          <PanelTutupBuku status={status} />
        </SectionCard>
      </AppShell>
    );
  }
  if (bagian === "cadangan") {
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Cadangkan dan pulihkan seluruh data">
        <SectionCard judul="Cadangkan & Pulihkan" ikon="dokumen"><PanelCadangan /></SectionCard>
      </AppShell>
    );
  }
  if (bagian === "saldo-company") {
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Saldo awal: saldo pembuka buku tiap lini">
        <SaldoAwalPanel bulan={typeof p.bulan === "string" ? p.bulan : undefined} />
      </AppShell>
    );
  }
  const akunDaftar = await prisma.akun.findMany({ orderBy: { kode: "asc" }, select: { kode: true, nama: true } });
  const opsiAkun: Opsi[] = akunDaftar.map((a) => ({ nilai: a.kode, label: `${a.kode} ${a.nama}` }));
  const opsiAkunBoleh: Opsi[] = [{ nilai: "", label: "(tanpa akun)" }, ...opsiAkun];
  const s = (v: string | null | undefined): string => v ?? "";

  if (bagian === "aset") {
    const [kategori, ket, sewa, aturan] = await Promise.all([prisma.kategoriAset.findMany({ orderBy: [{ urut: "asc" }, { nama: "asc" }] }), prisma.ketetapan.findMany({ where: { kunci: { in: [...KETETAPAN_ASET] } }, orderBy: { kunci: "asc" } }), prisma.sewa.findMany({ orderBy: [{ mulai: "asc" }, { nama: "asc" }] }), prisma.aturanAlokasi.findMany({ orderBy: { nama: "asc" } })]);
    const ketLini = await prisma.ketetapanLini.findMany({ where: { kunci: { in: [...KETETAPAN_ASET] } }, orderBy: [{ companyId: "asc" }, { kunci: "asc" }] });
    const kolKet: Kolom[] = [
      { kunci: "kunci", label: "Kunci", tipe: "mono", tetap: true, lebar: "200px" },
      { kunci: "nilai", label: "Nilai", tipe: "teks", lebar: "200px" },
      { kunci: "keterangan", label: "Keterangan", tipe: "panjang" },
    ];
    const barisKet = (daftar: readonly string[]): BarisData[] => ket.filter((k) => daftar.includes(k.kunci)).map((k) => ({ kunci: k.kunci, nilai: k.nilai, keterangan: s(k.keterangan) }));
    const selesaiSewa = (mulai: string, n: number) => { const t = Number(mulai.slice(0, 4)) * 12 + Number(mulai.slice(5)) - 1 + n - 1; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
    const kolKat: Kolom[] = [
      { kunci: "nama", label: "Kategori", tipe: "teks" },
      { kunci: "umurBulan", label: "Umur bawaan (bulan)", tipe: "teks", lebar: "170px" },
      { kunci: "metode", label: "Metode bawaan", tipe: "pilihan", opsi: dariDaftar(METODE_SUSUT), lebar: "190px" },
      { kunci: "aktif", label: "Aktif", tipe: "boolean", awal: true, lebar: "80px" },
      { kunci: "catatan", label: "Catatan", tipe: "teks" },
    ];
    const barisKat: BarisData[] = kategori.map((k) => ({ id: k.id, nama: k.nama, umurBulan: String(k.umurBulan), metode: k.metode, aktif: k.aktif, catatan: s(k.catatan) }));
    return (
      <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Aset dan sewa: aturan kapitalisasi, kategori aset beserta umur dan metode penyusutan, dan kontrak sewa (PSAK 73/116)">
        <div className="space-y-6">
          <SectionCard judul="Aturan kapitalisasi" ikon="pengaturan">
            <p className="mb-4 text-sm text-ink-soft">Pengeluaran berkategori aset dengan nominal <b>sama dengan atau di atas batas aset</b> masuk Daftar Aset dan disusutkan; di bawahnya dibebankan sebagai perlengkapan. Umur bawaan dipakai aset baru dari transaksi. Pada lini utama, aset tanpa proyek yang dibayar dari rekening bukan miliknya tidak dicatat di lini utama.</p>
            <TabelPengaturan key="aset-ket" tabel="ketetapan" kunciId="kunci" kolom={kolKet} baris={barisKet(KETETAPAN_ASET)} namaBaris="ketetapan" bolehTambah={false} bolehHapus={false} />
            <h3 className="mb-1 mt-6 text-sm font-bold">Nilai khusus per lini (pewarisan)</h3>
            <p className="mb-3 text-sm text-ink-soft">Nilai di atas adalah <b>bawaan untuk semua lini</b>. Bila satu lini punya batas aset atau umur sendiri, tambahkan di sini; lini tanpa baris tetap mewarisi nilai bawaan. Hapus baris untuk kembali mewarisi. Lini utama memakai nilai bawaan.</p>
            <TabelPengaturan key="aset-ket-lini" tabel="ketetapan-lini" kunciId="id" namaBaris="ketetapan lini"
              kolom={[
                { kunci: "companyId", label: "Lini", tipe: "pilihan", opsi: opsiLiniAktif, lebar: "200px" },
                { kunci: "kunci", label: "Ketetapan", tipe: "pilihan", opsi: [{ nilai: "batas_aset", label: "batas_aset (Rp)" }, { nilai: "umur_bulan", label: "umur_bulan (bulan)" }], lebar: "220px" },
                { kunci: "nilai", label: "Nilai", tipe: "teks", lebar: "180px" },
              ]}
              baris={ketLini.map((x) => ({ id: x.id, companyId: x.companyId, kunci: x.kunci, nilai: x.nilai }))} />
          </SectionCard>
          <SectionCard judul={`Kategori aset (${barisKat.length})`} ikon="aset">
            <p className="mb-4 text-sm text-ink-soft">Kategori memberi umur dan metode <b>bawaan</b> saat aset dibuat di Daftar Aset; keduanya boleh ditimpa per aset. Mengubah kategori <b>tidak mengubah aset yang sudah ada</b> (perubahan estimasi berlaku ke depan, PSAK 25). Metode: garis lurus (bawaan, saldo menurun (tarif ganda 2 ÷ umur), tanpa penyusutan (tanah). Penyusutan fiskal (kelompok 4/8/16/20 tahun) belum dihitung; ini penyusutan komersial.</p>
            <TabelPengaturan key="aset-kat" tabel="kategori-aset" kunciId="id" kolom={kolKat} baris={barisKat} namaBaris="kategori aset" bolehTambah bolehHapus />
          </SectionCard>
          <SectionCard judul={`Kontrak sewa, dibayar lunas di muka (${sewa.length})`} ikon="aset">
            <p className="mb-4 text-sm text-ink-soft">Tiap kontrak dicatat sebagai <b>aset hak guna</b> lalu diamortisasi merata ke beban sewa selama masanya; karena dibayar di muka, liabilitas sewanya nol. <b>Pemegang</b> = lini yang membukukan asetnya. Bila ruangnya dipakai bersama, pasang <b>Aturan alokasi</b> persen tetap. <b>Akun pembayar</b> kosong = dibayar pemilik (Modal Pemilik).</p>
            {!utamaLini ? <p className="rounded-lg bg-netral-soft px-4 py-3 text-sm">{KOSONG_LINI}</p> : (
              <TabelPengaturan key="sewa" tabel="sewa" kunciId="id" namaBaris="kontrak sewa"
                kolom={[
                  { kunci: "nama", label: "Objek sewa", tipe: "teks" },
                  { kunci: "mulai", label: "Mulai (yyyy-mm)", tipe: "teks", lebar: "130px" },
                  { kunci: "bulan", label: "Masa (bulan)", tipe: "teks", lebar: "110px" },
                  { kunci: "total", label: "Total (Rp)", tipe: "teks", lebar: "160px" },
                  { kunci: "companyId", label: "Pemegang", tipe: "pilihan", opsi: opsiLiniAktif, lebar: "180px" },
                  { kunci: "aturanId", label: "Aturan alokasi", tipe: "pilihan", opsi: [{ nilai: "", label: "(tidak dibagi)" }, ...aturan.map((a) => ({ nilai: a.id, label: a.nama }))], lebar: "190px" },
                  { kunci: "akunBayar", label: "Akun pembayar", tipe: "pilihan", opsi: opsiAkunBoleh, lebar: "220px" },
                ]}
                baris={sewa.map((x) => ({ id: x.id, nama: x.nama, mulai: x.mulai, bulan: String(x.bulan), total: String(Number(x.total)), companyId: x.companyId, aturanId: s(x.aturanId), akunBayar: s(x.akunBayar) }))} />
            )}
            {sewa.map((x) => (
              <p key={x.id} className="mt-3 rounded-lg bg-netral-soft px-4 py-3 text-sm">Sewa {x.nama}: <b>Rp {rupiah(Number(x.total))}</b> mulai {x.mulai} sampai {selesaiSewa(x.mulai, x.bulan)}; amortisasi <b>Rp {rupiah(Number(x.total) / x.bulan)}</b> per bulan.</p>
            ))}
          </SectionCard>
        </div>
      </AppShell>
    );
  }

  let kolom: Kolom[] = [], baris: BarisData[] = [], namaBaris = "";
  const tabelApi: string = bagian;
  const kunciId = "id" as const;
  let isianTetap: BarisData | undefined, kamusUi: React.ReactNode = null, sebelumCari: React.ReactNode = null, kunciTabel: string | undefined, bolehTambah = true, bolehHapus = true, peringatanHapus: string | undefined;

  if (bagian === "akun") {
    const d = await prisma.akun.findMany({ orderBy: { kode: "asc" } });
    namaBaris = "akun";
    kolom = [
      { kunci: "kode", label: "Kode", tipe: "mono", tetap: true, lebar: "110px" },
      { kunci: "nama", label: "Nama akun", tipe: "teks" },
      { kunci: "kelompok", label: "Kelompok", tipe: "pilihan", opsi: dariDaftar(KELOMPOK), lebar: "170px" },
      { kunci: "normalBalance", label: "Saldo normal", tipe: "pilihan", opsi: dariDaftar(SALDO_NORMAL), lebar: "130px" },
      { kunci: "aktif", label: "Aktif", tipe: "boolean", awal: true, lebar: "80px" },
    ];
    baris = d.map((a) => ({ id: a.id, kode: a.kode, nama: a.nama, kelompok: a.kelompok, normalBalance: a.normalBalance, aktif: a.aktif }));
  } else if (bagian === "kamus") {
    // Kamus per lini bisnis: dropdown memilih cakupan. Lini = kamus akun buku itu; "all" = aturan alokasi lintas lini (laporan gabungan).
    const idUtamaLini = utamaLini?.id ?? "";
    const opsiLini: Opsi[] = liniAktif.filter((c) => c.id !== idUtamaLini).map((c) => ({ nilai: c.id, label: c.nama }));
    const cakupanOpsi: Opsi[] = [...opsiLiniAktif, { nilai: "all", label: "Semua (alokasi, laporan gabungan)" }];
    const cakupan = cakupanOpsi.find((o) => o.nilai === p.lini)?.nilai ?? idUtamaLini ?? "all";
    const aturanKamus = await prisma.aturanAlokasi.findMany({ orderBy: { nama: "asc" } });
    const d = await prisma.kamusKategori.findMany({ orderBy: [{ arah: "asc" }, { nama: "asc" }], include: { akunPerCompany: true } });
    namaBaris = "kategori";
    // Semua kolom tetap ada di data baris (agar simpan tidak mengosongkan kolom yang disembunyikan); hanya kolom tampil yang berbeda per cakupan.
    baris = d.map((k) => ({ id: k.id, nama: k.nama, arah: k.arah, akunKode: s(k.akunKode), dicatat: k.dicatat, kategoriAset: k.kategoriAset, catatan: s(k.catatan), companyId: s(k.companyId), porsiLini: s(k.porsiLini), modeAlokasi: !(k.companyId ?? "").includes(",") ? "TIDAK" : k.porsiLini ? "PERSENTASE" : "YA", aturanId: s(k.aturanId), dicatatLini: cakupan !== idUtamaLini && cakupan !== "all" ? k.akunPerCompany.some((a) => a.companyId === cakupan) : false, akunCompanyKode: cakupan !== idUtamaLini && cakupan !== "all" ? s(k.akunPerCompany.find((a) => a.companyId === cakupan)?.akunKode) : s(k.akunCompanyKode) }));
    const kolNama: Kolom = { kunci: "nama", label: "Kategori", tipe: "teks" };
    const kolArah: Kolom = { kunci: "arah", label: "Arah", tipe: "pilihan", opsi: dariDaftar(ARAH), lebar: "110px" };
    const namaCakupan = cakupanOpsi.find((o) => o.nilai === cakupan)?.label ?? cakupan;
    if (cakupan === "all") {
      kolom = [
        { ...kolNama, tetap: true }, { ...kolArah, tetap: true },
        { kunci: "aturanId", label: "Aturan alokasi", tipe: "pilihan", opsi: [{ nilai: "", label: "(tidak ada)" }, ...aturanKamus.map((a) => ({ nilai: a.id, label: a.nama }))], awal: "", lebar: "200px" },
        { kunci: "modeAlokasi", label: "Alokasi", tipe: "pilihan", opsi: [{ nilai: "TIDAK", label: "Tidak" }, { nilai: "YA", label: "Ya (porsi pendapatan)" }, { nilai: "PERSENTASE", label: "Persentase (tetap)" }], awal: "TIDAK", lebar: "170px" },
        { kunci: "companyId", label: "Lini Bisnis Alokasi", tipe: "multi", opsi: opsiLini, lebar: "230px" },
        { kunci: "porsiLini", label: `Persentase per lini (${opsiLini[0]?.nilai ?? "a"}:40,${opsiLini[1]?.nilai ?? "b"}:60; jumlah 100)`, tipe: "teks", lebar: "240px" },
      ];
    } else {
      // Judul kolom dan tombol SAMA untuk setiap lini. Hanya sumber isian Akun dan Dicatat yang mengikuti lini terpilih
      // (satu lini menyimpannya di baris kategori, lini lain di tabel akun per company).
      const utama = cakupan === idUtamaLini;
      kolom = [
        kolNama, kolArah,
        { kunci: utama ? "akunKode" : "akunCompanyKode", label: "Akun", tipe: "pilihan", opsi: opsiAkunBoleh, lebar: "240px" },
        { kunci: utama ? "dicatat" : "dicatatLini", label: "Dicatat", tipe: "boolean", awal: true, lebar: "90px" },
        { kunci: "kategoriAset", label: "Aset", tipe: "boolean", lebar: "80px" },
        { kunci: "catatan", label: "Catatan", tipe: "teks" },
      ];
    }
    const ketCakupan = cakupan === "all"
      ? "Lini mana yang menanggung kategori. Aturan alokasi (Pengaturan › Alokasi) bisa melibatkan lini utama dan mengutamakan aturannya. Tanpa aturan: satu lini = seluruhnya ke lini itu; dua lini atau lebih = dibagi (porsi tetap bila diisi, selain itu menurut porsi pendapatan)."
      : `Kamus buku ${namaCakupan}: kategori menentukan akun jurnal. Akun dan Dicatat khusus lini ini; nama, Arah, Aset, dan Catatan berlaku untuk semua lini. Menghapus kategori juga berlaku untuk semua lini.`;
    kamusUi = (
      <div className="space-y-3">
        <p className="text-sm text-ink-soft">{ketCakupan}</p>
      </div>
    );
    kunciTabel = `kamus-${cakupan}`;
    sebelumCari = <PilihLiniKamus nilai={cakupan} opsi={cakupanOpsi} />;
    bolehTambah = cakupan !== "all";
    bolehHapus = cakupan !== "all";
    peringatanHapus = "Kategori ini dihapus untuk SEMUA lini.";
    isianTetap = { cakupanLini: cakupan };
  } else if (bagian === "kata-kunci") {
    const [d, h, P] = await Promise.all([prisma.aturanPengecualian.findMany(), prisma.kataKunciHutang.findMany(), muatPeran(prisma)]);
    const akunUtang = P.cari("UTANG_PINJAMAN") ?? "";
    namaBaris = "kata kunci";
    kolom = [
      { kunci: "kataKunci", label: "Kata kunci", tipe: "teks" },
      { kunci: "lini", label: "Lini bisnis", tipe: "multi", opsi: opsiLiniAktif, lebar: "220px", kosong: "Semua lini", petunjuk: ["Kosong = semua lini", "Hanya lini ini", "Lini yang dicentang"] },
      { kunci: "dicatat", label: "Dicatat", tipe: "boolean", awal: true, lebar: "100px" },
      { kunci: "akunKode", label: "Akun", tipe: "pilihan", lebar: "360px", opsi: [
        ...opsiAkunBoleh.filter((o) => o.nilai !== akunUtang),
        { nilai: "HUTANG:PINJAMAN", label: `${akunUtang} Hutang: pinjaman diterima (uang masuk)` },
        { nilai: "HUTANG:PEMBAYARAN", label: `${akunUtang} Hutang: pembayaran (uang keluar)` },
      ] },
    ];
    baris = [
      ...d.map((a) => ({ id: a.id, kataKunci: a.kataKunci, lini: a.lini, dicatat: a.tindakan === "AKUN", akunKode: s(a.akunKode) })),
      ...h.map((x) => ({ id: `h:${x.id}`, kataKunci: x.kataKunci, lini: x.lini, dicatat: x.aktif, akunKode: `HUTANG:${x.jenis}` })),
    ].sort((a, b) => a.kataKunci.localeCompare(b.kataKunci, "id"));
  } else {
    const d = await prisma.aliasProyek.findMany({ orderBy: { alias: "asc" } });
    namaBaris = "alias";
    kolom = [
      { kunci: "alias", label: "Nama di data sumber", tipe: "teks" },
      { kunci: "namaBaku", label: "Nama baku proyek", tipe: "teks" },
      { kunci: "catatan", label: "Catatan", tipe: "teks" },
    ];
    baris = d.map((a) => ({ id: a.id, alias: a.alias, namaBaku: a.namaBaku, catatan: s(a.catatan) }));
  }

  return (
    <AppShell aktif="pengaturan" judul={judulBagian} subjudul="Ketentuan yang dipakai mesin pembukuan. Ubah, tambah, atau hapus, lalu klik Simpan.">
      <div className="space-y-6">
        <SectionCard judul={`${judulBagian} (${baris.length})`} ikon="pengaturan">
          <p className="mb-4 text-sm text-ink-soft">{KETERANGAN[bagian as keyof typeof KETERANGAN]}</p>
          {bagian === "kamus" && kamusUi}
          <TabelPengaturan key={kunciTabel ?? bagian} tabel={tabelApi} kunciId={kunciId} kolom={kolom} baris={baris} namaBaris={namaBaris} bolehTambah={bolehTambah} bolehHapus={bolehHapus} peringatanHapus={peringatanHapus} sebelumCari={sebelumCari} isianTetap={isianTetap} />
        </SectionCard>
      </div>
    </AppShell>
  );
}

// Catatan atas Laporan Keuangan satu bulan untuk lini mana pun (atau gabungan).
// Semua angka dihitung dari jurnal lewat PERAN akun; teks kebijakan punya bawaan umum yang bisa diganti:
// templat per lini (CatatanTeks bulan "*", Pengaturan > Identitas & Laporan) lalu perubahan per bulan.
import { prisma } from "@/lib/prisma";
import { konteks, proyekBulan, danaBulan } from "@/lib/tampil-cache";
import { neraca, neracaSaldo, type BarisNeracaSaldo } from "@/lib/laporan";
import { NAMA_BULAN, rentang, hariSebelum, labelBulan, BULAN_PENCATATAN } from "@/lib/periode";
import { ID_ALL, muatLini, pilihUtama } from "@/lib/company";
import { muatPeran, type Peran, type PetaPeran } from "@/lib/peran";
import { bulanMulaiLini } from "@/lib/jurnal";
import { ambilPengaturanLaporan } from "@/lib/pengaturan-laporan";

/** Teks bawaan Informasi Umum (umum untuk perusahaan mana pun). Teks kosong tidak ditampilkan. */
export const TEKS_UMUM: Record<string, string> = {
  "umum.pembuka": "{perusahaan} menyajikan laporan keuangan periode {bulan} dalam Rupiah.",
  "umum.tahap_awal": "",
  "umum.awal_operasional": "{awal} ditetapkan sebagai awal pencatatan rinci per transaksi.",
  "umum.saldo_awal": "Posisi keuangan sebelum {awal} disajikan sebagai saldo awal. Karena itu laporan periode pertama tidak memuat angka pembanding.",
  "umum.asal_kas": "",
  "umum.tambahan_modal": "",
  "umum.lanjutan": "Saldo awal periode ini mengikuti saldo akhir laporan keuangan bulan sebelumnya.",
};

/** Nomor catatan per peran akun (kolom "Catatan" di Laba Rugi dan Neraca). */
const NOMOR_PERAN: [Peran, number][] = [
  ["KAS", 3], ["PIUTANG", 4], ["PIUTANG_LAIN", 5], ["SEWA_DIMUKA", 5], ["BEBAN_SEWA", 5],
  ["PERSEDIAAN", 6], ["PDP", 6], ["HPP_PROYEK", 6], ["HPP_PENJUALAN", 6], ["ASET_TETAP", 7], ["AKUM_SUSUT", 7], ["BEBAN_SUSUT", 7],
  ["UTANG_PINJAMAN", 8], ["UANG_MUKA", 8], ["UTANG_PPN", 8], ["MODAL_DISETOR", 9], ["MODAL_PEMILIK", 9], ["LABA_DITAHAN", 9],
  ["TUNGGU_KELUAR", 10], ["TUNGGU_MASUK", 10], ["PENDAPATAN_PROYEK", 2], ["PENJUALAN", 2], ["PENDAPATAN_LAIN", 2],
];

/** Kode akun suatu peran dalam cakupan: satu lini, atau semua akun yang dipakai lini mana pun (gabungan). */
function akunCakupan(P: PetaPeran, ids: string[], peran: Peran): string[] {
  return [...new Set(ids.map((id) => P.cari(peran, id)).filter((x): x is string => !!x))];
}

async function cakupan(companyId: string) {
  const [lini, P] = await Promise.all([muatLini(prisma), muatPeran(prisma)]);
  const utama = pilihUtama(lini);
  const ids = companyId === ID_ALL ? lini.filter((c) => c.aktif).map((c) => c.id) : [companyId];
  return { lini, P, utama, ids, A: (r: Peran) => akunCakupan(P, ids, r) };
}

/** Peta kode akun -> nomor catatan untuk lini yang ditampilkan. */
export async function nomorCatatan(companyId: string): Promise<Record<string, number>> {
  const { A } = await cakupan(companyId);
  const hasil: Record<string, number> = {};
  for (const [peran, n] of NOMOR_PERAN) for (const k of A(peran)) hasil[k] ??= n;
  return hasil;
}

/** Baris tabel: o = "t" tebal, "g" garis atas, "o" lewati bila nol. c2 = kolom tengah (tanggal selesai) bila ada. */
export type BarisCatatan = { uraian: string; c2?: string; nilai: number; o?: string };
export type TabelCatatan = { judul?: string; teks?: string; baris: BarisCatatan[]; tigaKolom?: boolean };
export type Catatan = { nomor: number; judul: string; tabel: TabelCatatan[]; teks: string[] };

export type DataCatatan = {
  entitas: string; awalTeks: string;
  bulan: string; pertama: boolean; tanggalAkhir: string; namaBulan: string; tahun: number;
  kebijakan: { judul?: string; teks: string; kunci: string }[];
  asalKas: string; // narasi asal saldo Kas awal (hanya laporan pertama)
  /** Paragraf bagian 1 Informasi Umum (teks bawaan atau hasil edit bulan ini). */
  umum: { pembuka: string; tahapAwal: string; awalOperasional: string; saldoAwal: string; tambahanModal: string; lanjutan: string };
  /** Kunci teks yang bulan ini sudah diubah dari bawaan (untuk tanda "diubah" dan tombol Kembalikan ke default). */
  diubah: string[];
  /** Catatan tambahan buatan sendiri untuk bulan ini; nomornya melanjutkan Catatan 10. */
  tambahan: { id: string; nomor: number; judul: string; teks: string }[];
  terkunci: boolean;
  awal: BarisCatatan[]; // tabel saldo awal (hanya laporan pertama)
  catatan: Catatan[];
};

const bulatkan = (n: number) => Math.round(n * 100) / 100;
const nol = (n: number) => Math.abs(n) < 0.005;
const rup2 = (n: number) => new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const rp0 = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(n));

function tanggalAkhirBulan(bulan: string): string {
  const [t, b] = bulan.split("-").map(Number);
  return `${new Date(Date.UTC(t, b, 0)).getUTCDate()} ${NAMA_BULAN[b]} ${t}`;
}

const jenisTambahanModal = (entitas: string): [string, string][] => [
  ["hak_pakai", "Ditambah: hak pakai aset (kontribusi pemilik)"],
  ["biaya_dibayar_pemilik", `Ditambah: biaya operasional dan pembelian ${entitas} yang dibayar dari rekening lain`],
  ["ppn_masukan", "Ditambah: PPN masukan atas pembelian yang dibayar dari rekening lain"],
  ["dana_terpakai", `Dikurangi: dana ${entitas} di rekening lain yang terpakai`],
  ["pengembalian", "Dikurangi: pengembalian tambahan modal kepada pemilik"],
  ["koreksi", "Koreksi tambahan modal"],
  ["lain", "Mutasi lain tambahan modal"],
];

/** Rincian mutasi modal/kontribusi pemilik bulan itu menurut jenis; jenis diturunkan dari sumber jurnal. */
async function rincianTambahanModal(bulan: string, ids: string[], akun: string[]): Promise<Record<string, number>> {
  const { mulai, berikut } = rentang(bulan);
  const baris = await prisma.jurnalBaris.findMany({
    where: { akunKode: { in: akun }, jurnal: { companyId: { in: ids }, tanggal: { gte: mulai, lt: berikut } } },
    include: { jurnal: { select: { sumber: true, uraian: true } } },
  });
  const hasil: Record<string, number> = {};
  const tambah = (j: string, v: number) => { hasil[j] = bulatkan((hasil[j] ?? 0) + v); };
  for (const b of baris) {
    const { sumber, uraian } = b.jurnal;
    const kredit = Number(b.kredit), debit = Number(b.debit);
    if (kredit > 0) {
      tambah(sumber === "OTOMATIS" && uraian.includes("Hak pakai") ? "hak_pakai"
        : sumber === "FAKTUR_MASUKAN" ? "ppn_masukan"
        : sumber === "PEMASUKAN" || sumber === "PENGELUARAN" ? "biaya_dibayar_pemilik"
        : sumber === "KOREKSI" ? "koreksi" : "lain", kredit);
    }
    if (debit > 0) {
      tambah(sumber === "OTOMATIS" && uraian.includes("di rekening lain terpakai") ? "dana_terpakai"
        : sumber === "PINDAH_AKUN" ? "pengembalian"
        : sumber === "KOREKSI" ? "koreksi" : "lain", -debit);
    }
  }
  return hasil;
}

export async function dataCatatan(bulan: string, companyId?: string): Promise<DataCatatan> {
  const dasar = await cakupan(companyId ?? ID_ALL);
  const idUtama = dasar.utama?.id ?? "";
  const cid = companyId ?? idUtama;
  const { ids, A: akunPeran, lini } = companyId ? dasar : await cakupan(cid);
  const semua = cid === ID_ALL;
  const denganUtama = semua || cid === idUtama; // proyek dan dana di rekening lain hanya dibukukan lini utama
  const set = await ambilPengaturanLaporan(cid);
  const entitas = set.namaPerusahaan;
  const info = lini.find((c) => c.id === cid);
  const mulaiLini = await bulanMulaiLini(prisma);
  const bulanAwal = semua ? [...mulaiLini.values()].sort()[0] ?? BULAN_PENCATATAN[0] : mulaiLini.get(cid) ?? BULAN_PENCATATAN[0];
  const [ns, nr, ring, dana, ketetapan, rinci] = await Promise.all([
    neracaSaldo(bulan, cid), neraca(bulan, cid),
    denganUtama ? konteks().then(() => proyekBulan(bulan)) : Promise.resolve([] as Awaited<ReturnType<typeof proyekBulan>>),
    denganUtama ? danaBulan(bulan) : Promise.resolve({ awal: 0, penerimaan: 0, pengeluaran: 0, terpakai: 0, akhir: 0 }),
    prisma.ketetapan.findMany(), rincianTambahanModal(bulan, ids, akunPeran("MODAL_PEMILIK")),
  ]);
  const ket = new Map(ketetapan.map((x) => [x.kunci, x.nilai]));
  const angka = (kunci: string) => Number(ket.get(kunci) ?? 0);
  const [tahun, nb] = bulan.split("-").map(Number);
  const tanggalAkhir = tanggalAkhirBulan(bulan);
  const pertama = bulan === bulanAwal;
  const awalTeks = `1 ${labelBulan(bulanAwal)}`;

  // Saldo per akun, bertanda debit(+)/kredit(-).
  const kosong = { awal: 0, md: 0, mk: 0, akhir: 0 };
  const peta = new Map<string, BarisNeracaSaldo>(ns.baris.map((b) => [b.kode, b]));
  // Saldo sebuah peran = jumlah semua akun yang memegang peran itu dalam cakupan.
  const A = (peran: Peran) => akunPeran(peran).reduce((t, kode) => {
    const b = peta.get(kode);
    return b ? { awal: t.awal + b.awalD - b.awalK, md: t.md + b.mutD, mk: t.mk + b.mutK, akhir: t.akhir + b.akhirD - b.akhirK } : t;
  }, kosong);
  const adaIsi = (x: { awal: number; md: number; mk: number; akhir: number }) => !(nol(x.awal) && nol(x.md) && nol(x.mk) && nol(x.akhir));
  const R = (uraian: string, nilai: number, o?: string): BarisCatatan => ({ uraian, nilai, o });
  const tampil = (b: BarisCatatan[]) => b.filter((x) => !(x.o?.includes("o") && nol(x.nilai)));

  const catatan: Catatan[] = [];
  const PJ = ring;

  // 3. Kas dan Bank
  {
    const kas = A("KAS");
    const tunai = denganUtama ? angka("kas_tunai") : 0;
    const tabel: TabelCatatan[] = [{ baris: [
      R("Saldo awal bulan", kas.awal),
      R("Penambahan bulan ini (penerimaan, pinjaman, hibah, bunga, setoran modal)", kas.md, "o"),
      R("Pengurangan bulan ini (biaya proyek dan operasional, pajak, biaya bank)", -kas.mk, "o"),
      R(`Total Kas dan Bank, saldo akhir ${tanggalAkhir}`, kas.akhir, "tg"),
    ] }];
    if (!nol(tunai) || !nol(dana.akhir)) {
      const baris = [R("Kas perusahaan", tunai), R(`Rekening bank ${entitas} (sesuai mutasi bank)`, kas.akhir - tunai - dana.akhir)];
      if (!nol(dana.akhir)) baris.push(R(`Dana ${entitas} di rekening lain (Catatan 9)`, dana.akhir));
      baris.push(R("Total Kas dan Bank", kas.akhir, "tg"));
      tabel.push({ teks: "Saldo akhir terdiri dari:", baris });
    }
    catatan.push({ nomor: 3, judul: "Kas dan Bank", tabel, teks: [] });
  }

  // 4. Piutang Usaha
  if (denganUtama || adaIsi(A("PIUTANG"))) {
    const p = A("PIUTANG");
    const tabel: TabelCatatan[] = [{ baris: [
      R("Saldo awal bulan", p.awal),
      R("Diakui bulan ini (proyek selesai dan PPN keluaran)", p.md, "o"),
      R("Pelunasan bulan ini", -p.mk, "o"),
      R(`Total Piutang Usaha, saldo akhir ${tanggalAkhir}`, p.akhir, "tg"),
    ] }];
    const diakui = PJ.filter((x) => !nol(x.piutangBaru));
    if (diakui.length > 0) {
      const jml = diakui.reduce((t, x) => t + x.piutangBaru, 0);
      const baris: BarisCatatan[] = diakui.map((x) => ({ uraian: x.nama, c2: tglSelesai(x.tanggalSelesai), nilai: x.piutangBaru }));
      const sisa = bulatkan(p.md - jml);
      if (!nol(sisa)) baris.push({ uraian: "PPN keluaran dan penyesuaian lain", c2: "", nilai: sisa });
      baris.push({ uraian: "Total diakui bulan ini", c2: "", nilai: p.md, o: "tg" });
      tabel.push({ teks: "Piutang yang diakui bulan ini:", baris, tigaKolom: true });
    }
    catatan.push({ nomor: 4, judul: "Piutang Usaha", tabel, teks: [] });
  }

  // 5. Piutang Lain-lain dan Sewa Dibayar di Muka (hanya bila ada saldo atau mutasi sewa)
  {
    const pl = A("PIUTANG_LAIN"), sw = A("SEWA_DIMUKA");
    if (!(nol(pl.akhir) && nol(sw.akhir) && nol(sw.md))) {
      const teks: string[] = [];
      const sewa = await prisma.sewa.findMany({ where: semua ? {} : { companyId: cid } });
      const perBulan = sewa.filter((x) => x.mulai <= bulan).reduce((t, x) => t + Number(x.total) / x.bulan, 0);
      if (perBulan > 0 && !nol(sw.akhir)) {
        const lancar = Math.min(sw.akhir, perBulan * 12);
        teks.push(`Bagian yang jatuh dalam 12 bulan disajikan sebagai aset lancar (Rp${rp0(lancar)}), sisanya Rp${rp0(sw.akhir - lancar)} sebagai aset tidak lancar. Amortisasi sebesar Rp${rp0(perBulan)} per bulan.`);
      }
      catatan.push({ nomor: 5, judul: "Piutang Lain-lain dan Sewa Dibayar di Muka", teks, tabel: [{ baris: [
        R(`Piutang lain-lain, saldo akhir ${tanggalAkhir}`, pl.akhir, "o"),
        R("Sewa dibayar di muka, saldo awal bulan", sw.awal, "o"),
        R("Penambahan bulan ini", sw.md, "o"),
        R("Amortisasi bulan ini", -sw.mk, "o"),
        R("Sewa dibayar di muka, saldo akhir", sw.akhir, "tg"),
      ] }] });
    }
  }

  // 6. Persediaan, Pekerjaan Dalam Proses, dan HPP
  {
    const d = A("PDP"), stok = A("PERSEDIAAN"), hp = A("HPP_PROYEK"), hj = A("HPP_PENJUALAN");
    const hpp = bulatkan(hp.md - hp.mk + hj.md - hj.mk);
    const adaProyek = adaIsi(d), adaStok = adaIsi(stok);
    if (adaProyek || adaStok || !nol(hpp)) {
      const tabel: TabelCatatan[] = [];
      if (adaStok) tabel.push({ teks: "Persediaan:", baris: [R("Saldo awal bulan", stok.awal), R("Penambahan bulan ini", stok.md, "o"), R("Pengurangan bulan ini (termasuk barang terjual)", -stok.mk, "o"), R(`Persediaan, saldo akhir ${tanggalAkhir}`, stok.akhir, "tg")] });
      if (adaProyek) {
        const baris: BarisCatatan[] = PJ.filter((x) => !nol(x.pdpAkhir)).map((x) => ({ uraian: x.nama, c2: tglSelesai(x.tanggalSelesai), nilai: x.pdpAkhir }));
        const sisa = bulatkan(d.akhir - baris.reduce((t, x) => t + x.nilai, 0));
        if (!nol(sisa)) baris.push({ uraian: "Biaya proyek lain / penyesuaian", c2: "", nilai: sisa });
        baris.push({ uraian: "Total Pekerjaan Dalam Proses", c2: "", nilai: d.akhir, o: "tg" });
        tabel.push({ teks: `Proyek yang belum diakui per ${tanggalAkhir} (tanggal selesai menunjukkan bulan proyek akan diakui):`, baris, tigaKolom: true });
      }
      catatan.push({ nomor: 6, judul: adaStok ? (adaProyek ? "Persediaan, Pekerjaan Dalam Proses, dan HPP" : "Persediaan dan HPP") : "Pekerjaan Dalam Proses dan HPP", tabel,
        teks: [`HPP bulan ${NAMA_BULAN[nb]} ${tahun} sebesar Rp${rp0(hpp)}.`] });
    }
  }

  // 7. Aset Tetap
  {
    const a = A("ASET_TETAP"), ak = A("AKUM_SUSUT");
    catatan.push({ nomor: 7, judul: "Aset Tetap", teks: [], tabel: [{ baris: [
      R("Harga perolehan, saldo awal bulan", a.awal),
      R("Penambahan bulan ini", a.md, "o"),
      R("Pengurangan bulan ini", -a.mk, "o"),
      R("Harga perolehan, saldo akhir", a.akhir, "tg"),
      R("Akumulasi penyusutan, saldo awal bulan", ak.awal),
      R("Penyusutan bulan ini", -ak.mk, "o"),
      R("Akumulasi penyusutan, saldo akhir", ak.akhir, "tg"),
      R(`Nilai buku ${tanggalAkhir}`, a.akhir + ak.akhir, "tg"),
    ] }] });
  }

  // 8. Utang Pinjaman, Uang Muka Pelanggan, Utang PPN
  {
    const pj = A("UTANG_PINJAMAN"), um = A("UANG_MUKA"), ppn = A("UTANG_PPN");
    const baris: BarisCatatan[] = [R("Utang pinjaman operasional", -pj.akhir, "o")];
    let jml = 0;
    for (const x of PJ) if (!nol(x.umAkhir)) { baris.push(R(`Uang Muka Pelanggan: ${x.nama}`, x.umAkhir)); jml += x.umAkhir; }
    const sisa = bulatkan(-um.akhir - jml);
    if (!nol(sisa)) baris.push(R("Uang Muka Pelanggan: lainnya / penyesuaian", sisa));
    baris.push(R("Utang PPN (PPN keluaran dikurangi PPN masukan)", -ppn.akhir, "o"));
    baris.push(R(`Total saldo akhir ${tanggalAkhir}`, -(pj.akhir + um.akhir + ppn.akhir), "tg"));
    catatan.push({ nomor: 8, judul: "Utang Pinjaman Operasional, Uang Muka Pelanggan, dan Utang PPN", teks: [], tabel: [{ baris }] });
  }

  // 9. Ekuitas (Tambahan Modal dirinci menurut jenis)
  {
    const mo = A("MODAL_DISETOR"), tm = A("MODAL_PEMILIK"), sl = A("LABA_DITAHAN"), lawan = A("LAWAN_SALDO_AWAL");
    const baris: BarisCatatan[] = [
      R("Modal disetor", -mo.akhir, "o"),
      R("Modal / kontribusi pemilik, saldo awal bulan", -tm.awal),
    ];
    let jml = 0;
    for (const [jenis, label] of jenisTambahanModal(entitas)) { const v = rinci[jenis] ?? 0; jml += v; baris.push(R(label, v, "o")); }
    const sisa = bulatkan(-tm.akhir - -tm.awal - jml);
    if (!nol(sisa)) baris.push(R("Tambahan bulan ini: penyesuaian lain", sisa));
    baris.push(R("Modal / kontribusi pemilik, saldo akhir", -tm.akhir, "tg"));
    baris.push(R("Modal dan laba ditahan dari saldo awal", -lawan.akhir, "o"));
    baris.push(R("Saldo laba (defisit) ditahan", -sl.akhir, "o"));
    baris.push(R(`Laba (rugi) tahun berjalan s.d. ${tanggalAkhir}`, nr.labaBerjalanAkhir));
    baris.push(R("Total Ekuitas", nr.totalEkuitas, "tg"));
    catatan.push({ nomor: 9, judul: "Ekuitas", teks: [], tabel: [{ baris }] });
  }

  // 10. Transaksi Menunggu Klasifikasi (hanya bila ada saldo)
  {
    const p = A("TUNGGU_KELUAR"), q = A("TUNGGU_MASUK");
    if (!(nol(p.akhir) && nol(q.akhir))) {
      catatan.push({ nomor: 10, judul: "Transaksi Menunggu Klasifikasi", tabel: [{ baris: [
        R("Pengeluaran menunggu klasifikasi", p.akhir, "o"),
        R("Penerimaan menunggu klasifikasi", -q.akhir, "o"),
      ] }], teks: ["Transaksi di atas belum dapat dikelompokkan ke akun yang tepat (misalnya pengembalian dana, refund, atau penyesuaian) dan ditahan sementara sampai klasifikasinya ditetapkan. Setelah ditetapkan, saldo ini dipindahkan ke akun yang sesuai dan tidak memengaruhi laba bulan ini."] });
    }
  }

  // 2. Kebijakan Akuntansi (teks tetap; batas aset dan umur dari Ketetapan)
  const batas = rp0(angka("batas_aset"));
  const umurTahun = Math.round(angka("umur_bulan") / 12) || 5;
  const kebijakan: { judul?: string; teks: string }[] = [
    { judul: "Pengakuan pendapatan", teks: info && !info.fiturProyek ? "Pendapatan diakui saat diterima atau saat barang/jasa diserahkan." : "Proyek diakui sebagai pendapatan saat selesai. Sebelum selesai, biaya proyek dicatat sebagai Pekerjaan Dalam Proses dan uang yang diterima sebagai Uang Muka Pelanggan." },
    { teks: "Nilai pendapatan proyek sebesar harga proyek sebelum PPN. PPN keluaran dicatat sebagai utang PPN dan PPh 23 dicatat saat pembayaran." },
    { judul: "Aset tetap", teks: `Metode garis lurus, mulai bulan perolehan. Barang di bawah Rp${batas} dibebankan, Rp${batas} ke atas dikapitalisasi. Aset baru disusutkan ${umurTahun} tahun mulai bulan berikutnya.` },
    { judul: "Sewa dibayar di muka", teks: "Diamortisasi dengan metode garis lurus selama masa sewa." },
    { judul: "Dasar penyusunan", teks: "Laporan disusun berdasarkan Standar Akuntansi Keuangan yang relevan, dari pencatatan transaksi harian dengan penyesuaian akhir bulan." },
  ];

  // 1. Tabel saldo awal (hanya laporan pertama): dihitung dari saldo awal Neraca, bukan angka tetap.
  const awal: BarisCatatan[] = [];
  const isian: Record<string, string> = {
    perusahaan: entitas, bulan: `${NAMA_BULAN[nb]} ${tahun}`, tanggal_akhir: tanggalAkhir, awal: awalTeks,
    sebelum_awal: tanggalAkhirBulan(hariSebelum(bulanAwal).toISOString().slice(0, 7)), batas_aset: `Rp${batas}`, umur_tahun: String(umurTahun),
  };
  if (pertama) {
    const tunai0 = denganUtama ? angka("kas_tunai") : 0, dana0 = denganUtama ? dana.awal : 0, kas0 = A("KAS").awal;
    Object.assign(isian, { saldo_kas: `Rp${rup2(kas0)}`, kas_tunai: `Rp${rup2(tunai0)}`, dana_awal: `Rp${rup2(dana0)}`, saldo_bank: `Rp${rup2(kas0 - tunai0 - dana0)}` });
    for (const r of nr.aset) if (!nol(r.awal)) awal.push(R(r.nama, r.awal));
    awal.push(R(`Total aset ${awalTeks}`, nr.totalAsetAwal, "tg"));
    for (const r of [...nr.liabilitas, ...nr.ekuitas]) if (!nol(r.awal)) awal.push(R(r.nama, r.awal));
    awal.push(R(`Total liabilitas dan ekuitas ${awalTeks}`, nr.totalLiabilitasAwal + nr.totalEkuitasAwal, "tg"));
  }

  // Urutan: 2 (kebijakan, ditampilkan terpisah), lalu 3..10.
  // Templat lini (bulan "*") mengganti teks bawaan; perubahan bulan itu menimpa templat. Isian {perusahaan}, {bulan},
  // {tanggal_akhir}, {awal}, {sebelum_awal}, {batas_aset}, {umur_tahun}, {saldo_kas}, {kas_tunai}, {saldo_bank}, {dana_awal} diganti otomatis.
  const pemilikTeks = semua ? ID_ALL : cid;
  const [simpanan, templat, tambahanDb, kunciBulanIni] = await Promise.all([
    prisma.catatanTeks.findMany({ where: { companyId: pemilikTeks, bulan } }),
    prisma.catatanTeks.findMany({ where: { companyId: pemilikTeks, bulan: "*" } }),
    prisma.catatanTambahan.findMany({ where: { companyId: pemilikTeks, bulan }, orderBy: [{ urut: "asc" }, { id: "asc" }] }),
    prisma.periodeCompany.findMany({ where: { bulan, status: "TERKUNCI", companyId: { in: ids } } }),
  ]);
  const timpa = new Map(simpanan.map((x) => [x.kunci, x.teks]));
  const dariTemplat = new Map(templat.map((x) => [x.kunci, x.teks]));
  const diubah: string[] = [];
  const isi = (t: string) => t.replace(/\{([a-z_]+)\}/g, (asli, k: string) => isian[k] ?? asli);
  const T = (kunci: string, bawaan: string) => {
    const o = timpa.get(kunci);
    if (o !== undefined) { diubah.push(kunci); return isi(o); }
    return isi(dariTemplat.get(kunci) ?? bawaan);
  };
  const U = (kunci: string) => T(kunci, TEKS_UMUM[kunci]);
  const umum = {
    pembuka: U("umum.pembuka"), tahapAwal: U("umum.tahap_awal"), awalOperasional: U("umum.awal_operasional"),
    saldoAwal: U("umum.saldo_awal"), tambahanModal: U("umum.tambahan_modal"), lanjutan: U("umum.lanjutan"),
  };
  const kebijakanAkhir = kebijakan.map((x, i) => ({ ...x, kunci: `kebijakan.${i}`, teks: T(`kebijakan.${i}`, x.teks) }));
  const catatanAkhir = catatan.map((c) => ({ ...c, teks: c.teks.map((x, i) => T(`c${c.nomor}.${i}`, x)) }));
  const nomorTambahan = Math.max(10, ...catatan.map((c) => c.nomor));
  const tambahan = tambahanDb.map((x, i) => ({ id: x.id, nomor: nomorTambahan + 1 + i, judul: x.judul, teks: x.teks }));
  return {
    entitas, awalTeks, bulan, pertama, tanggalAkhir, namaBulan: NAMA_BULAN[nb], tahun, kebijakan: kebijakanAkhir, asalKas: pertama ? U("umum.asal_kas") : "",
    umum, diubah, tambahan, terkunci: ids.length > 0 && kunciBulanIni.length >= ids.length, awal: tampil(awal), catatan: catatanAkhir,
  };
}

function tglSelesai(d: Date | null): string {
  if (!d) return "-";
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

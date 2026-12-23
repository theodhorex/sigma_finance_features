// Menyusun isi laporan sebagai "dokumen" netral (judul, teks, tabel) yang kemudian dirender ke xlsx / pdf / csv / json.
// Generik: nama, logo, dan penandatangan dari Pengaturan; akun dan lini dari data.
import { prisma } from "@/lib/prisma";
import { ID_ALL, daftarCompany, saringJurnal } from "@/lib/company";
import { labaRugi, labaRugiTampil, neraca, neracaSaldo, perubahanEkuitas, type BarisLaporan } from "@/lib/laporan";
import { labaRugiSegmen } from "@/lib/segmen";
import { dataCatatan, nomorCatatan } from "@/lib/catatan";
import { BULAN_PENCATATAN, labelBulan, periodeTeks, tanggalAkhirTeks } from "@/lib/periode";

export type Kolom = { label: string; lebar: number; rata?: "L" | "C" | "R" };
export type BarisDok = { jenis: "sec" | "line" | "sub" | "tot"; nilai: (string | number | null)[] };
export type Blok = { t: "h" | "p"; teks: string } | { t: "tabel"; kolom: Kolom[]; baris: BarisDok[] };
export type Dokumen = { sheet: string; judul: string; periode: string; blok: Blok[]; tanpaPdf?: boolean };

const bulat = (n: number) => Math.round(n * 100) / 100;
const nol = (n: number) => Math.abs(n) < 0.005;
const tabel = (kolom: Kolom[], baris: BarisDok[]): Blok => ({ t: "tabel", kolom, baris });
const r = (jenis: BarisDok["jenis"], ...nilai: (string | number | null)[]): BarisDok => ({ jenis, nilai });
const uraian = (lebar = 0.52): Kolom => ({ label: "Uraian", lebar });
const angka = (label: string, lebar = 0.19): Kolom => ({ label, lebar, rata: "R" });
const CAT: Kolom = { label: "Catatan", lebar: 0.1, rata: "C" };

async function dokLabaRugi(bulan: string, companyId: string, nomor: Record<string, number>): Promise<Dokumen> {
  const [lr, segmen] = await Promise.all([labaRugiTampil(bulan, companyId), labaRugiSegmen([bulan])]);
  const rinci = (x: BarisLaporan[]) => x.filter((a) => !nol(a.bulanIni) || !nol(a.akumulasi)).map((a) => r("line", a.nama, nomor[a.kode] ?? "", a.bulanIni, a.akumulasi));
  const jum = (jenis: "sub" | "tot", label: string, a: number, b: number) => r(jenis, label, "", a, b);
  const baris: BarisDok[] = [
    r("sec", "PENDAPATAN USAHA", "", null, null), ...rinci(lr.pendapatan), jum("sub", "Total Pendapatan Usaha", lr.totalPendapatan, lr.totalPendapatanAkumulasi),
    r("sec", "HARGA POKOK PENJUALAN (HPP)", "", null, null), ...rinci(lr.hpp), jum("sub", "Total HPP", lr.totalHpp, lr.totalHppAkumulasi),
    jum("tot", "LABA KOTOR", lr.labaKotor, lr.labaKotorAkumulasi),
    r("sec", "BEBAN OPERASIONAL", "", null, null), ...rinci(lr.beban), jum("sub", "Total Beban Operasional", lr.totalBeban, lr.totalBebanAkumulasi),
    r("sec", "PENDAPATAN LAIN", "", null, null), ...rinci(lr.pendapatanLain), jum("sub", "Total Pendapatan Lain", lr.totalPendapatanLain, lr.totalPendapatanLainAkumulasi),
    jum("tot", "LABA (RUGI) BERSIH", lr.labaBersih, lr.labaBersihAkumulasi),
  ];
  // Baris keterangan alokasi (sudah termasuk dalam angka di atas).
  const i = segmen.kolom.findIndex((k) => k.id === companyId);
  const nilai = (kunci: string) => { const b = segmen.baris.find((x) => x.kunci === kunci)!; return companyId === ID_ALL ? b.total : i < 0 ? 0 : b.nilai[i]; };
  if (!nol(nilai("pendapatanAlokasi")) || !nol(nilai("bebanAlokasi"))) {
    baris.push(r("sec", "Termasuk hasil alokasi bulan ini", "", null, null), r("line", "Pendapatan dari alokasi", "", nilai("pendapatanAlokasi"), null), r("line", "Beban dari alokasi", "", nilai("bebanAlokasi"), null));
  }
  return { sheet: "Laba Rugi", judul: "LAPORAN LABA RUGI", periode: `Periode ${periodeTeks(bulan)}`, blok: [tabel([uraian(), CAT, angka(labelBulan(bulan)), angka("s.d. bulan ini")], baris)] };
}

async function dokNeraca(bulan: string, companyId: string, nomor: Record<string, number>): Promise<Dokumen> {
  const nr = await neraca(bulan, companyId);
  const rinci = (x: typeof nr.aset) => x.filter((a) => !nol(a.akhir) || !nol(a.awal)).map((a) => r("line", a.nama, nomor[a.kode] ?? "", a.akhir, a.awal));
  const baris: BarisDok[] = [
    r("sec", "ASET", "", null, null), ...rinci(nr.aset), r("tot", "TOTAL ASET", "", nr.totalAset, nr.totalAsetAwal),
    r("sec", "LIABILITAS", "", null, null), ...rinci(nr.liabilitas), r("sub", "TOTAL LIABILITAS", "", nr.totalLiabilitas, nr.totalLiabilitasAwal),
    r("sec", "EKUITAS", "", null, null), ...rinci(nr.ekuitas), r("line", "Laba (Rugi) Tahun Berjalan", "", nr.labaBerjalanAkhir, nr.labaBerjalanAwal),
    r("sub", "TOTAL EKUITAS", "", nr.totalEkuitas, nr.totalEkuitasAwal),
    r("tot", "TOTAL LIABILITAS DAN EKUITAS", "", bulat(nr.totalLiabilitas + nr.totalEkuitas), bulat(nr.totalLiabilitasAwal + nr.totalEkuitasAwal)),
  ];
  return { sheet: "Neraca", judul: "LAPORAN POSISI KEUANGAN (NERACA)", periode: `Per tanggal ${tanggalAkhirTeks(bulan)}`, blok: [tabel([uraian(), CAT, angka(`Akhir ${labelBulan(bulan)}`), angka("Awal bulan")], baris)] };
}

async function dokEkuitas(bulan: string, companyId: string): Promise<Dokumen> {
  const pe = await perubahanEkuitas(bulan, companyId);
  const nilai = (b: { modalDisetor: number; tambahanModal: number; labaDitahan: number; labaBerjalan: number; total: number }) => [b.modalDisetor, b.tambahanModal, b.labaDitahan, b.labaBerjalan, b.total];
  return {
    sheet: "Perubahan Ekuitas", judul: "LAPORAN PERUBAHAN EKUITAS", periode: `Periode ${periodeTeks(bulan)}`,
    blok: [tabel([uraian(0.3), angka("Modal disetor", 0.14), angka("Modal pemilik", 0.14), angka("Laba ditahan", 0.14), angka("Laba berjalan", 0.14), angka("Total", 0.14)],
      [...pe.baris.map((b) => r("line", b.uraian, ...nilai(b))), r("tot", "SALDO AKHIR BULAN", ...nilai(pe.akhir))])],
  };
}

async function dokNeracaSaldo(bulan: string, companyId: string): Promise<Dokumen> {
  const ns = await neracaSaldo(bulan, companyId);
  const t = ns.total;
  return {
    sheet: "Neraca Saldo", judul: "NERACA SALDO", periode: `Periode ${periodeTeks(bulan)}`, tanpaPdf: true,
    blok: [tabel([{ label: "Kode", lebar: 0.08 }, { label: "Nama akun", lebar: 0.26 }, angka("Awal debit", 0.11), angka("Awal kredit", 0.11), angka("Mutasi debit", 0.11), angka("Mutasi kredit", 0.11), angka("Akhir debit", 0.11), angka("Akhir kredit", 0.11)],
      [...ns.baris.map((b) => r("line", b.kode, b.nama, b.awalD, b.awalK, b.mutD, b.mutK, b.akhirD, b.akhirK)), r("tot", "", "TOTAL", t.awalD, t.awalK, t.mutD, t.mutK, t.akhirD, t.akhirK)])],
  };
}

async function dokCatatan(bulan: string, companyId: string): Promise<Dokumen> {
  const d = await dataCatatan(bulan, companyId);
  const blok: Blok[] = [{ t: "h", teks: "1. Informasi Umum" }, { t: "p", teks: d.umum.pembuka }];
  const tabelCatatan = (baris: { uraian: string; c2?: string; nilai: number; o?: string }[], tiga = false) => {
    const isi = baris.filter((b) => !(b.o?.includes("o") && nol(b.nilai)));
    const jenis = (o?: string): BarisDok["jenis"] => (o?.includes("t") || o?.includes("g") ? "sub" : "line");
    return tiga
      ? tabel([{ label: "Proyek", lebar: 0.6 }, { label: "Tanggal selesai", lebar: 0.18, rata: "C" }, angka("Rp", 0.22)], isi.map((b) => r(jenis(b.o), b.uraian, b.c2 ?? "", b.nilai)))
      : tabel([uraian(0.72), angka("Rp", 0.28)], isi.map((b) => r(jenis(b.o), b.uraian, b.nilai)));
  };
  if (d.pertama) {
    for (const teks of [d.umum.tahapAwal, d.umum.awalOperasional, d.umum.saldoAwal]) if (teks) blok.push({ t: "p", teks });
    if (d.awal.length > 2) blok.push({ t: "p", teks: `Susunan saldo awal ${d.awalTeks}:` }, tabelCatatan(d.awal));
    if (d.asalKas) blok.push({ t: "p", teks: d.asalKas });
    if (d.umum.tambahanModal) blok.push({ t: "p", teks: d.umum.tambahanModal });
  } else if (d.umum.lanjutan) blok.push({ t: "p", teks: d.umum.lanjutan });
  blok.push({ t: "h", teks: "2. Kebijakan Akuntansi" }, ...d.kebijakan.map((k, i): Blok => ({ t: "p", teks: `${i + 1}) ${k.judul ? `${k.judul}. ` : ""}${k.teks}` })));
  for (const c of d.catatan) {
    blok.push({ t: "h", teks: `${c.nomor}. ${c.judul}` });
    for (const t of c.tabel) { if (t.teks) blok.push({ t: "p", teks: t.teks }); blok.push(tabelCatatan(t.baris, t.tigaKolom)); }
    for (const teks of c.teks) blok.push({ t: "p", teks });
  }
  for (const x of d.tambahan) blok.push({ t: "h", teks: `${x.nomor}. ${x.judul}` }, ...x.teks.split(/\n\s*\n/).map((teks): Blok => ({ t: "p", teks })));
  return { sheet: "CALK", judul: "CATATAN ATAS LAPORAN KEUANGAN", periode: `Periode ${periodeTeks(bulan)}`, blok };
}

export async function laporanKeuangan(bulan: string, companyId: string): Promise<Dokumen[]> {
  const nomor = await nomorCatatan(companyId);
  return [await dokLabaRugi(bulan, companyId, nomor), await dokNeraca(bulan, companyId, nomor), await dokEkuitas(bulan, companyId), await dokNeracaSaldo(bulan, companyId), await dokCatatan(bulan, companyId)];
}

export async function labaRugiPerLini(bulan: string): Promise<Dokumen[]> {
  const s = await labaRugiSegmen([bulan]);
  const lebar = 0.74 / (s.kolom.length + 1);
  return [{
    sheet: "Laba Rugi per Lini", judul: "LAPORAN LABA RUGI PER LINI BISNIS", periode: `Periode ${periodeTeks(bulan)}`,
    blok: [tabel([uraian(0.26), ...s.kolom.map((k) => angka(k.nama, lebar)), angka("Total", lebar)], s.baris.map((b) => r(b.kunci === "laba" ? "tot" : "line", b.label, ...b.nilai, b.total)))],
  }];
}

/** Laporan satu tahun: Laba Rugi per bulan, Neraca akhir, Laba Rugi per lini setahun. */
export async function laporanTahunan(tahun: string, companyId: string): Promise<Dokumen[]> {
  const ada = await prisma.jurnal.groupBy({ by: ["periode"], where: { ...saringJurnal(companyId), sumber: { not: "SALDO_AWAL" } } });
  const bulan = BULAN_PENCATATAN.filter((b) => b.startsWith(`${tahun}-`) && ada.some((x) => x.periode === b));
  if (!bulan.length) return [];
  const lr = await Promise.all(bulan.map((b) => labaRugi(b, companyId)));
  const lebar = 0.76 / (bulan.length + 1);
  const baris: BarisDok[] = [];
  const jumlah = (v: number[]) => bulat(v.reduce((a, b) => a + b, 0));
  const kelompok = (judul: string, ambil: (x: (typeof lr)[number]) => BarisLaporan[]) => {
    const akun = new Map<string, string>();
    for (const x of lr) for (const a of ambil(x)) if (!nol(a.bulanIni)) akun.set(a.kode, a.nama);
    const total = lr.map((x) => bulat(ambil(x).reduce((t, a) => t + a.bulanIni, 0)));
    baris.push(r("sec", judul, ...bulan.map(() => null), null));
    for (const [kode, nama] of [...akun].sort()) { const v = lr.map((x) => ambil(x).find((a) => a.kode === kode)?.bulanIni ?? 0); baris.push(r("line", nama, ...v, jumlah(v))); }
    baris.push(r("sub", `Total ${judul.toLowerCase()}`, ...total, jumlah(total)));
  };
  kelompok("PENDAPATAN USAHA", (x) => x.pendapatan); kelompok("HPP", (x) => x.hpp); kelompok("BEBAN OPERASIONAL", (x) => x.beban); kelompok("PENDAPATAN LAIN", (x) => x.pendapatanLain);
  const laba = lr.map((x) => x.labaBersih);
  baris.push(r("tot", "LABA (RUGI) BERSIH", ...laba, jumlah(laba)));
  const terakhir = bulan[bulan.length - 1];
  const nomor = await nomorCatatan(companyId);
  const hasil: Dokumen[] = [
    { sheet: "Laba Rugi per Bulan", judul: "LAPORAN LABA RUGI PER BULAN", periode: `Tahun ${tahun} (${labelBulan(bulan[0])} s.d. ${labelBulan(terakhir)})`, blok: [tabel([uraian(0.24), ...bulan.map((b) => angka(labelBulan(b).split(" ")[0], lebar)), angka("Jumlah", lebar)], baris)] },
    await dokNeraca(terakhir, companyId, nomor),
  ];
  if (companyId === ID_ALL && (await daftarCompany()).length > 1) {
    const s = await labaRugiSegmen(bulan);
    const l = 0.74 / (s.kolom.length + 1);
    hasil.push({ sheet: "Laba Rugi per Lini", judul: "LAPORAN LABA RUGI PER LINI BISNIS", periode: `Tahun ${tahun}`, blok: [tabel([uraian(0.26), ...s.kolom.map((k) => angka(k.nama, l)), angka("Total", l)], s.baris.map((b) => r(b.kunci === "laba" ? "tot" : "line", b.label, ...b.nilai, b.total)))] });
  }
  return hasil;
}

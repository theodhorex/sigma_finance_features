// Laporan dihitung langsung dari baris jurnal (tidak ada angka yang disimpan terpisah).
import * as React from "react";
import { prisma } from "@/lib/prisma";
import { rentang } from "@/lib/periode";
import { ID_ALL, daftarCompany, idUtama, saringJurnal } from "@/lib/company";
import { muatPeran } from "@/lib/peran";

export type BarisNeracaSaldo = {
  kode: string; nama: string; kelompok: string;
  awalD: number; awalK: number; mutD: number; mutK: number; akhirD: number; akhirK: number;
  tutup: number; // bagian mutasi bersih (debit - kredit) yang berasal dari jurnal tutup buku
};

// Dalam satu permintaan halaman, laporan yang sama (mis. Neraca Saldo bulan X) dipakai banyak komponen: hasilnya dihitung sekali (React cache).
// Di luar render (skrip uji, API) cache tidak aktif dan fungsi berjalan biasa.
const memo = <A extends unknown[], R>(f: (...a: A) => Promise<R>): ((...a: A) => Promise<R>) => (typeof React.cache === "function" ? React.cache(f) : f);

const bulatkan = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => Number(v ?? 0);

/**
 * Neraca Saldo satu bulan: saldo awal (semua jurnal sebelum bulan), mutasi bulan itu, saldo akhir.
 * Akun laba rugi kumulatif sampai tutup buku tahunan memindahkannya ke saldo laba.
 */
async function neracaSaldoAsli(bulan: string, companyId: string): Promise<{ baris: BarisNeracaSaldo[]; total: Omit<BarisNeracaSaldo, "kode" | "nama" | "kelompok" | "tutup"> }> {
  const { mulai, berikut } = rentang(bulan);
  const [akun, sebelum, dalam, penutup] = await Promise.all([
    prisma.akun.findMany({ orderBy: { kode: "asc" } }),
    prisma.jurnalBaris.groupBy({ by: ["akunKode"], where: { jurnal: { tanggal: { lt: mulai }, ...saringJurnal(companyId) } }, _sum: { debit: true, kredit: true } }),
    prisma.jurnalBaris.groupBy({ by: ["akunKode"], where: { jurnal: { tanggal: { gte: mulai, lt: berikut }, ...saringJurnal(companyId) } }, _sum: { debit: true, kredit: true } }),
    prisma.jurnalBaris.groupBy({ by: ["akunKode"], where: { jurnal: { tanggal: { gte: mulai, lt: berikut }, sumber: "TUTUP_BUKU", ...saringJurnal(companyId) } }, _sum: { debit: true, kredit: true } }),
  ]);
  const t = new Map(penutup.map((x) => [x.akunKode, x._sum]));
  const s = new Map(sebelum.map((x) => [x.akunKode, x._sum]));
  const d = new Map(dalam.map((x) => [x.akunKode, x._sum]));
  const baris: BarisNeracaSaldo[] = [];
  for (const a of akun) {
    const awalNet = bulatkan(num(s.get(a.kode)?.debit) - num(s.get(a.kode)?.kredit));
    const mutD = bulatkan(num(d.get(a.kode)?.debit));
    const mutK = bulatkan(num(d.get(a.kode)?.kredit));
    const akhirNet = bulatkan(awalNet + mutD - mutK);
    if (awalNet === 0 && mutD === 0 && mutK === 0 && akhirNet === 0) continue;
    baris.push({
      kode: a.kode, nama: a.nama, kelompok: a.kelompok, tutup: bulatkan(num(t.get(a.kode)?.debit) - num(t.get(a.kode)?.kredit)),
      awalD: awalNet > 0 ? awalNet : 0, awalK: awalNet < 0 ? -awalNet : 0, mutD, mutK,
      akhirD: akhirNet > 0 ? akhirNet : 0, akhirK: akhirNet < 0 ? -akhirNet : 0,
    });
  }
  const jum = (f: (b: BarisNeracaSaldo) => number) => bulatkan(baris.reduce((t, b) => t + f(b), 0));
  return {
    baris,
    total: {
      awalD: jum((b) => b.awalD), awalK: jum((b) => b.awalK), mutD: jum((b) => b.mutD), mutK: jum((b) => b.mutK),
      akhirD: jum((b) => b.akhirD), akhirK: jum((b) => b.akhirK),
    },
  };
}

// ---------------------------------------------------------------- Laba Rugi, Neraca, Perubahan Ekuitas (T5)

export type BarisLaporan = { kode: string; nama: string; bulanIni: number; akumulasi: number };
export type LabaRugi = {
  bulan: string;
  pendapatan: BarisLaporan[]; hpp: BarisLaporan[]; beban: BarisLaporan[]; pendapatanLain: BarisLaporan[];
  totalPendapatan: number; totalHpp: number; labaKotor: number; totalBeban: number; totalPendapatanLain: number;
  labaBersih: number;
  totalPendapatanAkumulasi: number; totalHppAkumulasi: number; labaKotorAkumulasi: number; totalBebanAkumulasi: number; totalPendapatanLainAkumulasi: number;
  labaBersihAkumulasi: number;
};

/**
 * Laba Rugi satu bulan. "Bulan ini" = mutasi bulan itu menurut sifat akun; "akumulasi" = saldo akun sejak awal pencatatan
 * (saldo awal Juni sudah memuat laba Januari-Mei di 3-2100, jadi akumulasi dihitung dari jurnal Juni dst. seperti V7).
 */
async function labaRugiAsli(bulan: string, companyId: string): Promise<LabaRugi> {
  const { baris } = await neracaSaldo(bulan, companyId);
  const kel = (k: string) => baris.filter((b) => b.kelompok === k);
  const peta = (k: string, sifat: "K" | "D"): BarisLaporan[] => kel(k).map((b) => ({
    kode: b.kode, nama: b.nama,
    // Jurnal tutup buku tidak mengurangi pendapatan/beban di Laba Rugi.
    bulanIni: bulatkan((sifat === "K" ? -1 : 1) * (b.mutD - b.mutK - b.tutup)),
    akumulasi: bulatkan((sifat === "K" ? -1 : 1) * (b.akhirD - b.akhirK - b.tutup)),
  }));
  const pendapatan = peta("PENDAPATAN", "K"), hpp = peta("HPP", "D"), beban = peta("BEBAN", "D"), pendapatanLain = peta("PENDAPATAN_LAIN", "K");
  const jml = (x: BarisLaporan[], f: "bulanIni" | "akumulasi") => bulatkan(x.reduce((t, r) => t + r[f], 0));
  const r = (f: "bulanIni" | "akumulasi") => {
    const p = jml(pendapatan, f), h = jml(hpp, f), b = jml(beban, f), l = jml(pendapatanLain, f);
    return { p, h, b, l, kotor: bulatkan(p - h), laba: bulatkan(p - h - b + l) };
  };
  const m = r("bulanIni"), a = r("akumulasi");
  return {
    bulan, pendapatan, hpp, beban, pendapatanLain,
    totalPendapatan: m.p, totalHpp: m.h, labaKotor: m.kotor, totalBeban: m.b, totalPendapatanLain: m.l, labaBersih: m.laba,
    totalPendapatanAkumulasi: a.p, totalHppAkumulasi: a.h, labaKotorAkumulasi: a.kotor, totalBebanAkumulasi: a.b, totalPendapatanLainAkumulasi: a.l, labaBersihAkumulasi: a.laba,
  };
}

export type BarisNeraca = { kode: string; nama: string; akhir: number; awal: number };
export type Neraca = {
  bulan: string; aset: BarisNeraca[]; liabilitas: BarisNeraca[]; ekuitas: BarisNeraca[];
  labaBerjalanAkhir: number; labaBerjalanAwal: number;
  totalAset: number; totalLiabilitas: number; totalEkuitas: number; selisih: number; selisihAwal: number;
  totalAsetAwal: number; totalLiabilitasAwal: number; totalEkuitasAwal: number;
};

/** Neraca akhir bulan (dan awal bulan sebagai pembanding). Laba tahun berjalan = jumlah saldo akun pendapatan, HPP, dan beban. */
async function neracaAsli(bulan: string, companyId: string): Promise<Neraca> {
  const { baris } = await neracaSaldo(bulan, companyId);
  const grup = (k: string, tanda: 1 | -1): BarisNeraca[] => baris.filter((b) => b.kelompok === k).map((b) => ({
    kode: b.kode, nama: b.nama, akhir: bulatkan(tanda * (b.akhirD - b.akhirK)), awal: bulatkan(tanda * (b.awalD - b.awalK)),
  }));
  const aset = grup("ASET", 1), liabilitas = grup("LIABILITAS", -1), ekuitas = grup("EKUITAS", -1);
  const labaDari = (f: "akhir" | "awal") => bulatkan(-baris.filter((b) => ["PENDAPATAN", "PENDAPATAN_LAIN", "HPP", "BEBAN"].includes(b.kelompok))
    .reduce((t, b) => t + (f === "akhir" ? b.akhirD - b.akhirK : b.awalD - b.awalK), 0));
  const labaBerjalanAkhir = labaDari("akhir"), labaBerjalanAwal = labaDari("awal");
  const jml = (x: BarisNeraca[], f: "akhir" | "awal") => bulatkan(x.reduce((t, r) => t + r[f], 0));
  const totalAset = jml(aset, "akhir"), totalLiabilitas = jml(liabilitas, "akhir"), totalEkuitas = bulatkan(jml(ekuitas, "akhir") + labaBerjalanAkhir);
  const totalAsetAwal = jml(aset, "awal"), totalLiabilitasAwal = jml(liabilitas, "awal"), totalEkuitasAwal = bulatkan(jml(ekuitas, "awal") + labaBerjalanAwal);
  return {
    bulan, aset, liabilitas, ekuitas, labaBerjalanAkhir, labaBerjalanAwal,
    totalAset, totalLiabilitas, totalEkuitas, selisih: bulatkan(totalAset - totalLiabilitas - totalEkuitas),
    totalAsetAwal, totalLiabilitasAwal, totalEkuitasAwal, selisihAwal: bulatkan(totalAsetAwal - totalLiabilitasAwal - totalEkuitasAwal),
  };
}

export type PerubahanEkuitas = {
  bulan: string;
  baris: { uraian: string; modalDisetor: number; tambahanModal: number; labaDitahan: number; labaBerjalan: number; total: number }[];
  akhir: { modalDisetor: number; tambahanModal: number; labaDitahan: number; labaBerjalan: number; total: number };
  selisihDenganNeraca: number;
};

/** Laporan Perubahan Ekuitas satu bulan: modal disetor, modal pemilik, saldo laba ditahan, laba tahun berjalan. */
async function perubahanEkuitasAsli(bulan: string, companyId: string): Promise<PerubahanEkuitas> {
  const [ns, nr, lr, P] = await Promise.all([neracaSaldo(bulan, companyId), neraca(bulan, companyId), labaRugi(bulan, companyId), muatPeran(prisma)]);
  // Gabungan: peran bisa ditimpa per lini, jadi dijumlahkan dari semua akun yang ditunjuk untuk peran itu.
  const lini = companyId === ID_ALL ? [undefined, ...(await daftarCompany()).map((c) => c.id)] : [companyId];
  const kode = (peran: "MODAL_DISETOR" | "MODAL_PEMILIK" | "LABA_DITAHAN") => [...new Set(lini.map((id) => P.cari(peran, id)))].filter((x): x is string => !!x);
  const baris_ = (daftar: string[]) => ns.baris.filter((b) => daftar.includes(b.kode));
  const awal = (daftar: string[]) => bulatkan(baris_(daftar).reduce((t, b) => t + b.awalK - b.awalD, 0));
  const mut = (daftar: string[]) => bulatkan(baris_(daftar).reduce((t, b) => t + b.mutK - b.mutD + b.tutup, 0)); // tanpa jurnal tutup buku
  const tutup = bulatkan(-baris_(kode("LABA_DITAHAN")).reduce((t, b) => t + b.tutup, 0));
  const md = kode("MODAL_DISETOR"), mp = kode("MODAL_PEMILIK"), ld = kode("LABA_DITAHAN");
  const mk = (uraian: string, m: number, t: number, l: number, b: number) => ({ uraian, modalDisetor: m, tambahanModal: t, labaDitahan: l, labaBerjalan: b, total: bulatkan(m + t + l + b) });
  const baris = [
    mk("Saldo awal bulan", awal(md), awal(mp), awal(ld), nr.labaBerjalanAwal),
    mk("Penambahan modal disetor bulan ini", mut(md), 0, 0, 0),
    mk("Tambahan modal / kontribusi pemilik bulan ini", 0, mut(mp), 0, 0),
    mk("Pembagian saldo laba bulan ini", 0, 0, mut(ld), 0),
    mk("Laba (rugi) bersih bulan ini", 0, 0, 0, lr.labaBersih),
    ...(tutup ? [mk("Tutup buku: laba tahun berjalan dipindah ke saldo laba", 0, 0, tutup, -tutup)] : []),
  ];
  const j = (f: "modalDisetor" | "tambahanModal" | "labaDitahan" | "labaBerjalan" | "total") => bulatkan(baris.reduce((t, b) => t + b[f], 0));
  const akhir = { modalDisetor: j("modalDisetor"), tambahanModal: j("tambahanModal"), labaDitahan: j("labaDitahan"), labaBerjalan: j("labaBerjalan"), total: j("total") };
  return { bulan, baris, akhir, selisihDenganNeraca: bulatkan(akhir.total - nr.totalEkuitas) };
}

// Tanpa companyId = lini utama; "all" = gabungan semua lini. Argumen selalu dinormalkan agar cache per permintaan tetap kena.
const nsMemo = memo(neracaSaldoAsli), lrMemo = memo(labaRugiAsli), nrMemo = memo(neracaAsli), peMemo = memo(perubahanEkuitasAsli);
export const neracaSaldo = async (bulan: string, companyId?: string) => nsMemo(bulan, companyId || (await idUtama()));
export const labaRugi = async (bulan: string, companyId?: string) => lrMemo(bulan, companyId || (await idUtama()));
export const neraca = async (bulan: string, companyId?: string) => nrMemo(bulan, companyId || (await idUtama()));
export const perubahanEkuitas = async (bulan: string, companyId?: string) => peMemo(bulan, companyId || (await idUtama()));

// ---------------------------------------------------------------- rincian Pendapatan Usaha pada tampilan gabungan

async function labaRugiTampilAsli(bulan: string, companyId: string): Promise<LabaRugi> {
  const lr = await labaRugi(bulan, companyId);
  if (companyId !== ID_ALL) return lr;
  const lini = (await daftarCompany()).filter((c) => c.aktif);
  const per = await Promise.all(lini.map((c) => labaRugi(bulan, c.id)));
  const rinci: BarisLaporan[] = lini.map((c, i) => ({ kode: c.kode, nama: `Pendapatan ${c.nama}`, bulanIni: per[i].totalPendapatan, akumulasi: per[i].totalPendapatanAkumulasi }));
  // Pendapatan usaha di buku lain (mis. Belum Ditentukan) tidak boleh hilang: ditampilkan sebagai selisih agar total tetap sama dengan Laba Rugi gabungan.
  const bulanIni = bulatkan(lr.totalPendapatan - rinci.reduce((t, r) => t + r.bulanIni, 0));
  const akumulasi = bulatkan(lr.totalPendapatanAkumulasi - rinci.reduce((t, r) => t + r.akumulasi, 0));
  if (bulanIni !== 0 || akumulasi !== 0) rinci.push({ kode: "LAIN", nama: "Pendapatan usaha lainnya (belum terpetakan)", bulanIni, akumulasi });
  return { ...lr, pendapatan: rinci };
}
const lrTampilMemo = memo(labaRugiTampilAsli);
/** Laba Rugi untuk ditampilkan: sama dengan labaRugi(), kecuali gabungan yang Pendapatan Usahanya dirinci per lini. */
export const labaRugiTampil = async (bulan: string, companyId?: string) => lrTampilMemo(bulan, companyId || (await idUtama()));

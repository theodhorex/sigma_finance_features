// SATU mesin hitung ulang untuk semua lini (V3). Jurnal DITURUNKAN dari sumber dan dibuat ulang tiap hitung ulang;
// bulan yang dikunci untuk suatu lini dibekukan. Mesin tidak mengenal nama lini maupun kode akun.
import type { Prisma, PrismaClient, SumberJurnal } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { rentang, BULAN_PENCATATAN } from "@/lib/periode";
import { susutBulanIni, selisihBulan } from "@/lib/aset";
import { jurnalFaktur } from "@/lib/tax-engine";
import { jurnalHutangManual } from "@/lib/hutang-engine";
import { jurnalKoreksi } from "@/lib/jurnal-umum";
import { hitungHpp } from "@/lib/persediaan";
import { kunci, muatKonteks, type Konteks } from "@/lib/aturan";
import { muatKonteksLain, pendapatanPerLini, pilahLain, type KonteksLain, type TrxCompany } from "@/lib/company-engine";
import { klasifikasiBulan, hitungDana, hitungProyek, jurnalProyek, bulanMulaiLini, pasangSaldoAwal, type Dana, type Hitungan, type Klaim } from "@/lib/jurnal";
import { bagikanSpec, bagiAturan, berlaku, bulatkan, jadiAturan, type Aturan, type SpecLini } from "@/lib/alokasi";
import { cekSeimbang, type BarisSpec } from "@/lib/jurnal-tipe";
import { ID_BELUM, liniTerkunci, muatLini, pilihUtama, type Lini } from "@/lib/company";

type Tx = Prisma.TransactionClient;

// Urutan sumber saat jurnal bertanggal sama.
const URUT_SUMBER: Record<SumberJurnal, number> = {
  SALDO_AWAL: 0, PEMASUKAN: 1, PENGELUARAN: 2, PINDAH_AKUN: 3,
  FAKTUR_KELUARAN: 4, FAKTUR_MASUKAN: 5, KOREKSI: 6, OTOMATIS: 7, HUTANG: 8, TUTUP_BUKU: 9,
};
/** Jurnal yang dibuat ulang tiap hitung ulang (saldo awal dan tutup buku punya jalurnya sendiri). */
const SUMBER_DITURUNKAN: SumberJurnal[] = ["PEMASUKAN", "PENGELUARAN", "PINDAH_AKUN", "FAKTUR_KELUARAN", "FAKTUR_MASUKAN", "KOREKSI", "OTOMATIS", "HUTANG"];

const awalBulanIni = (bulan: string) => rentang(bulan).mulai;
const akhirBulan = (bulan: string) => new Date(rentang(bulan).berikut.getTime() - 86400000);

type Lingkungan = {
  c: KonteksLain; k: Konteks; utama: Lini; semua: Lini[];
  kurs: (bulan: string) => number;
  bernota: Set<string>;
};

async function muatLingkungan(tx: Tx): Promise<Lingkungan> {
  const k = await muatKonteks(tx);
  const c = await muatKonteksLain(tx, k);
  const ket = new Map((await tx.ketetapan.findMany({ where: { kunci: { startsWith: "kurs_usd" } } })).map((x) => [x.kunci, Number(x.nilai)]));
  return {
    c, k, utama: k.utama, semua: k.semuaLini,
    kurs: (bulan) => ket.get(`kurs_usd_${bulan}`) || ket.get("kurs_usd") || 16500,
    bernota: new Set((await tx.notaPembelian.findMany({ where: { transaksiId: { not: null } }, select: { transaksiId: true } })).map((n) => n.transaksiId as string)),
  };
}

type EntriAset = { trx: { id: string; uraian: string; kategori: string | null; tanggal: Date }; companyId: string; nominal: number; porsi?: [string, number][] };

// ---------------------------------------------------------------- transaksi yang diklaim Aturan Alokasi

/**
 * Transaksi yang dibagi utuh. Bila uangnya ada di rekening satu lini (pemegang), pemegang mencatat bagian lini lain ke Modal Pemilik
 * dan penerima mencatat lawannya dari Modal Pemilik. Bila rekeningnya bersama, tiap lini mencatat sisi kasnya sendiri.
 */
function jurnalKlaim(e: Lingkungan, x: Hitungan & { h: { klaim: Klaim } }): { specs: SpecLini[]; aset: EntriAset | null } {
  const { k, c, utama } = e;
  const { trx, h } = x, { aturan, pemegang, bagian } = h.klaim;
  const masuk = trx.arah === "MASUK", P = k.P;
  const kat = (masuk ? k.kamusMasuk : k.kamusKeluar).get(kunci(trx.kategori));
  const total = bulatkan(Number(trx.nominal));
  const asetKat = !masuk && !!k.kamusKeluar.get(kunci(trx.kategori))?.kategoriAset && total >= k.batasAset;
  const kamusAset = !masuk && !!c.keluar.get(kunci(trx.kategori))?.kategoriAset;
  const akunBagian = (cid: string) => {
    const lini = c.lini.get(cid);
    if (kamusAset) return asetKat && lini?.fiturAset !== false ? P("ASET_TETAP", cid) : P("PERLENGKAPAN", cid);
    if (masuk && lini?.awalanKategori && kunci(trx.kategori).startsWith(lini.awalanKategori.toLowerCase())) return P("PENJUALAN", cid);
    return (cid === utama.id ? undefined : kat?.akunPer.get(cid)) ?? kat?.akunKode ?? P(masuk ? "TUNGGU_MASUK" : "TUNGGU_KELUAR", cid);
  };
  const kas = (cid: string) => (cid === utama.id && !masuk ? h.akunKredit! : P("KAS", cid));
  const baris = (akun: string, n: number, debit: boolean, alokasi = 0): BarisSpec => ({ akunKode: akun, debit: debit ? n : 0, kredit: debit ? 0 : n, ...(alokasi ? { alokasi } : {}) });
  const spec = (cid: string, isi: BarisSpec[]): SpecLini => ({
    companyId: cid, tanggal: trx.tanggal, uraian: (cid === utama.id ? trx.uraian : `${trx.uraian} (alokasi ${cid})`).slice(0, 190),
    sumber: masuk ? "PEMASUKAN" : "PENGELUARAN", sumberId: cid === utama.id ? trx.id : `${trx.id}:${cid}`, urutDalamSumber: trx.baris, alokasi: aturan.nama, baris: isi,
  });
  const dibagi = bagian.filter(([, n]) => n > 0);
  const specs: SpecLini[] = [];
  const asisi = !masuk; // sisi akun lawan: pengeluaran di debit, pemasukan di kredit
  if (!pemegang) {
    for (const [cid, n] of dibagi) specs.push(spec(cid, [baris(akunBagian(cid), n, asisi, n), baris(kas(cid), n, !asisi)]));
  } else {
    const sendiri = dibagi.find(([cid]) => cid === pemegang)?.[1] ?? 0;
    const lain = bulatkan(total - sendiri);
    const isi: BarisSpec[] = [];
    if (sendiri > 0) isi.push(baris(akunBagian(pemegang), sendiri, asisi, sendiri));
    if (lain > 0) isi.push(baris(P("MODAL_PEMILIK", pemegang), lain, asisi));
    isi.push(baris(kas(pemegang), total, !asisi));
    specs.push(spec(pemegang, isi));
    for (const [cid, n] of dibagi) if (cid !== pemegang) specs.push(spec(cid, [baris(akunBagian(cid), n, asisi, n), baris(P("MODAL_PEMILIK", cid), n, !asisi)]));
  }
  let aset: EntriAset | null = null;
  if (asetKat) {
    const porsi = dibagi.filter(([cid]) => c.lini.get(cid)?.fiturAset !== false);
    if (porsi.length) aset = { trx, companyId: porsi[0][0], nominal: bulatkan(porsi.reduce((t, [, n]) => t + n, 0)), ...(porsi.length > 1 ? { porsi } : {}) };
  }
  return { specs, aset };
}

const diklaim = (x: Hitungan): x is Hitungan & { h: { klaim: Klaim } } => !!x.h.klaim;

// ---------------------------------------------------------------- aset

/** Sinkron aset yang lahir dari transaksi pada satu bulan. Isian manual (kode, lokasi, umur, residu, catatan) dipertahankan lewat transaksiId. */
async function sinkronAset(tx: Tx, e: Lingkungan, bulan: string, entri: EntriAset[], dilewati: Set<string>) {
  const { mulai, berikut } = rentang(bulan);
  const saring = { sumber: "OTOMATIS" as const, tanggalPerolehan: { gte: mulai, lt: berikut } };
  const lama = new Map((await tx.aset.findMany({ where: saring })).map((a) => [a.transaksiId, a]));
  await tx.aset.deleteMany({ where: { ...saring, companyId: { notIn: [...dilewati] } } });
  for (const x of entri) {
    if (dilewati.has(x.companyId) || x.porsi?.some(([c]) => dilewati.has(c))) continue;
    const m = lama.get(x.trx.id);
    const total = x.porsi ? bulatkan(x.porsi.reduce((t, [, n]) => t + n, 0)) : x.nominal;
    const umur = e.c.petaLini.get(x.companyId)?.get("umur_bulan");
    await tx.aset.create({ data: {
      nama: x.trx.uraian.slice(0, 190), kategori: m?.kategori ?? x.trx.kategori, tanggalPerolehan: x.trx.tanggal, harga: total, sumber: "OTOMATIS",
      transaksiId: x.trx.id, companyId: x.companyId,
      ...(umur ? { umurBulan: umur } : {}),
      ...(x.porsi && x.porsi.length > 1 ? { porsi: { create: x.porsi.map(([c, n]) => ({ companyId: c, persen: Math.round((n / total) * 1e8) / 1e6 })) } } : {}),
      ...(m ? { kode: m.kode, lokasi: m.lokasi, umurBulan: m.umurBulan, nilaiResidu: m.nilaiResidu, catatan: m.catatan } : {}),
    } });
  }
}

// ---------------------------------------------------------------- satu bulan transaksi

type HasilTransaksi = {
  specs: SpecLini[]; aset: EntriAset[]; pendapatan: Map<string, number>;
  tertahan: number; belumDiproses: number; direview: number; tidakDicatat: number;
};

/** Transaksi USD dikonversi dengan kurs bulan itu untuk buku lini lain; semua jurnal dalam Rupiah. */
const rupiahkan = <T extends TrxCompany>(t: T, kurs: number): T => (t.mataUang === "USD" ? { ...t, nominal: bulatkan(Number(t.nominal) * kurs) as unknown as T["nominal"] } : t);

/**
 * Memilah semua transaksi satu bulan menjadi jurnal tiap lini. `tulis` = simpan keputusan ke baris transaksi
 * (hanya bulan yang sedang dihitung).
 */
async function olahTransaksi(tx: Tx, e: Lingkungan, bulan: string, hitungan: Hitungan[], utamaDibuku: boolean, tulis: boolean): Promise<HasilTransaksi> {
  const { c, k, utama } = e;
  const { mulai, berikut } = rentang(bulan);
  const semua = await tx.transaksi.findMany({ where: { tanggal: { gte: mulai, lt: berikut } }, orderBy: [{ tanggal: "asc" }, { baris: "asc" }] });
  const milikUtama = new Map(hitungan.map((x) => [x.trx.id, x]));
  const keputusan = (t: (typeof semua)[number]) => (tulis && utamaDibuku ? milikUtama.get(t.id)?.h.keputusan ?? t.keputusan : t.keputusan ?? milikUtama.get(t.id)?.h.keputusan ?? null);
  const pendapatan = pendapatanPerLini(c, semua, (t) => keputusan(t as (typeof semua)[number]) === "INPUT");
  const hasil: HasilTransaksi = { specs: [], aset: [], pendapatan, tertahan: 0, belumDiproses: 0, direview: 0, tidakDicatat: 0 };
  const sisi = (companyId: string, sumber: SumberJurnal, t: TrxCompany & { baris: number }, urut: number, uraian: string, baris: BarisSpec[], sufiks = "", alokasi: string | null = null) =>
    hasil.specs.push({ companyId, tanggal: t.tanggal, uraian: uraian.slice(0, 190), sumber, sumberId: `${t.id}${sufiks}`, urutDalamSumber: urut, alokasi, baris });

  for (const asli of semua) {
    const t = rupiahkan(asli, e.kurs(bulan));
    const nominal = bulatkan(Number(t.nominal));

    if (t.arah === "PINDAH") {
      pindahAkun(e, t, bulan, sisi);
      continue;
    }

    // Lini utama lebih dulu.
    const x = milikUtama.get(t.id);
    const kep = keputusan(asli);
    const klaim = x && diklaim(x) && (utamaDibuku || asli.companyStatus === "ALOKASI") ? x : null;
    if (klaim) {
      const r = jurnalKlaim(e, klaim);
      hasil.specs.push(...r.specs);
      if (r.aset) hasil.aset.push(r.aset);
      if (tulis && utamaDibuku) await tx.transaksi.update({ where: { id: t.id }, data: { companyId: utama.id, companyStatus: "ALOKASI" } });
      continue;
    }
    if (kep === "INPUT") {
      if (x && x.h.keputusan === "INPUT" && x.h.akunDebit && x.h.akunKredit && x.h.nominalJurnal > 0) {
        const n = bulatkan(x.h.nominalJurnal);
        // proyek ditempel pada sisi akun proyek (PDP, uang muka, piutang) untuk Kertas Kerja Proyek.
        const akunProyek = [k.P.cari("PDP", utama.id), k.P.cari("UANG_MUKA", utama.id), k.P.cari("PIUTANG", utama.id)];
        const tag = (akun: string) => (akunProyek.includes(akun) ? x.h.proyekId : null);
        sisi(utama.id, t.arah === "MASUK" ? "PEMASUKAN" : "PENGELUARAN", t, t.baris, x.trx.uraian, [
          { akunKode: x.h.akunDebit, debit: n, kredit: 0, proyekId: tag(x.h.akunDebit) },
          { akunKode: x.h.akunKredit, debit: 0, kredit: n, proyekId: tag(x.h.akunKredit) },
        ]);
        if (x.h.asetBaru) hasil.aset.push({ trx: x.trx, companyId: utama.id, nominal: n });
      }
      if (tulis && nominal > 0 && (asli.companyId !== utama.id || asli.companyStatus !== "UTAMA")) await tx.transaksi.update({ where: { id: t.id }, data: { companyId: utama.id, companyStatus: "UTAMA" } });
      continue;
    }
    if (nominal <= 0) continue;
    if (kep == null) { hasil.belumDiproses++; continue; }
    if (kep === "REVIEW") { hasil.direview++; continue; }

    // Lini lain.
    const p = pilahLain(c, t, nominal, pendapatan, t.arah === "KELUAR" && e.bernota.has(t.id));
    if (tulis) await tx.transaksi.update({ where: { id: t.id }, data: { companyId: p.pn.companyId, companyStatus: p.pn.status, hutangJenis: p.lawan.hutang?.jenis ?? null, hutangKata: p.lawan.hutang?.kata ?? null } });
    if (p.pn.status === "TERTAHAN") hasil.tertahan++;
    hasil.tidakDicatat += p.tidakDicatat;
    const masuk = t.arah === "MASUK";
    const dibagi = p.pn.status === "ALOKASI";
    const sumber: SumberJurnal = masuk ? "PEMASUKAN" : "PENGELUARAN";
    const holder = p.pn.aturan ? pemegangRekening(c, t.rekening) : null;
    if (holder) {
      // Aturan Alokasi dengan uang di rekening satu lini: pemegang mencatat bagian lini lain ke Modal Pemilik.
      const spec: SpecLini = {
        companyId: holder, tanggal: t.tanggal, uraian: t.uraian.slice(0, 190), sumber, sumberId: t.id, urutDalamSumber: t.baris,
        baris: [
          { akunKode: masuk ? k.P("KAS", holder) : p.lawan.akun, debit: nominal, kredit: 0 },
          { akunKode: masuk ? p.lawan.akun : k.P("KAS", holder), debit: 0, kredit: nominal },
        ],
      };
      const bagianAkun = p.lawan.akun;
      hasil.specs.push(...bagikanSpec(spec, p.pn.aturan!, pendapatan, (akun) => akun === bagianAkun, k.P));
    } else {
      for (const b of p.bagian) {
        const alokasi = dibagi ? { alokasi: b.nominal } : {};
        const kas = k.P("KAS", b.companyId);
        sisi(b.companyId, sumber, t, t.baris, dibagi ? `${t.uraian} (alokasi ${b.companyId})` : t.uraian,
          masuk
            ? [{ akunKode: kas, debit: b.nominal, kredit: 0 }, { akunKode: b.akun, debit: 0, kredit: b.nominal, ...alokasi }]
            : [{ akunKode: b.akun, debit: b.nominal, kredit: 0, ...alokasi }, { akunKode: kas, debit: 0, kredit: b.nominal }],
          p.bagian.length + p.tidakDicatat > 1 || dibagi && (p.pn.lini?.length ?? 0) > 1 ? `:${b.companyId}` : "",
          dibagi ? p.pn.aturan?.nama ?? "porsi" : null);
      }
    }
    // Barang yang dialokasi ke dua lini atau lebih tetap SATU aset dengan porsi per lini.
    if (p.lawan.kapitalisasi && !masuk && p.bagian.length) {
      const porsi = p.bagian.map((b): [string, number] => [b.companyId, b.nominal]);
      hasil.aset.push({ trx: t, companyId: porsi[0][0], nominal: bulatkan(porsi.reduce((a, [, n]) => a + n, 0)), ...(porsi.length > 1 ? { porsi } : {}) });
    }
  }
  return hasil;
}

function pemegangRekening(c: KonteksLain, rekening: string): string | null {
  const r = c.rek.get(kunci(rekening));
  return r && r.mode === "SATU" ? r.companyId : null;
}

/**
 * Pindah Akun. Lini utama mencatat perpindahan antar akun rekeningnya. Lini lain: antar rekening satu lini tidak mengubah apa pun;
 * selain itu sisi pengirim dan penerima masuk akun menunggu klasifikasi di lininya masing-masing (rekening bersama = penampung).
 */
function pindahAkun(
  e: Lingkungan, t: TrxCompany & { baris: number }, bulan: string,
  sisi: (companyId: string, sumber: SumberJurnal, t: TrxCompany & { baris: number }, urut: number, uraian: string, baris: BarisSpec[], sufiks?: string) => void,
) {
  const { c, k, utama } = e;
  const nominal = bulatkan(Number(t.nominal));
  const du = k.rekening.get(kunci(t.rekening)), ke = k.rekening.get(kunci(t.rekeningKe));
  if (du?.akunKode && ke?.akunKode && du.akunKode !== ke.akunKode) {
    sisi(utama.id, "PINDAH_AKUN", t, t.baris, t.uraian, [{ akunKode: ke.akunKode, debit: nominal, kredit: 0 }, { akunKode: du.akunKode, debit: 0, kredit: nominal }]);
  }
  const dari = c.rek.get(kunci(t.rekening)), tujuan = c.rek.get(kunci(t.rekeningKe));
  if (!dari || !tujuan || nominal <= 0) return;
  const lini = (r: typeof dari) => (r.pemilik === "UTAMA" ? utama.id : r.mode === "SATU" && r.companyId ? r.companyId : ID_BELUM);
  const cd = lini(dari), ct = lini(tujuan);
  if (cd === ct) return; // satu lini (atau sama-sama bersama): hanya pindah dompet
  const uraian = `Pindah akun: ${t.uraian}`, urut = t.tanggal.getTime() % 100000;
  if (cd !== utama.id) sisi(cd, "PINDAH_AKUN", t, urut, uraian, [{ akunKode: k.P("TUNGGU_KELUAR", cd), debit: nominal, kredit: 0 }, { akunKode: k.P("KAS", cd), debit: 0, kredit: nominal }], ":keluar");
  if (ct !== utama.id) sisi(ct, "PINDAH_AKUN", t, urut, uraian, [{ akunKode: k.P("KAS", ct), debit: nominal, kredit: 0 }, { akunKode: k.P("TUNGGU_MASUK", ct), debit: 0, kredit: nominal }], ":masuk");
}

/** Simpan keputusan lini utama (dan Pindah Akun) ke baris transaksi. */
async function simpanKeputusan(tx: Tx, e: Lingkungan, bulan: string, hitungan: Hitungan[]) {
  const { k, utama } = e;
  const { mulai, berikut } = rentang(bulan);
  const pindah = await tx.transaksi.findMany({ where: { arah: "PINDAH", tanggal: { gte: mulai, lt: berikut } } });
  const hit = { input: 0, tidakInput: 0, review: 0 };
  for (const t of pindah) {
    const dari = k.rekening.get(kunci(t.rekening)), ke = k.rekening.get(kunci(t.rekeningKe));
    let keputusan: "INPUT" | "TIDAK_INPUT" | "REVIEW", alasan: string;
    if (!dari?.akunKode || !ke?.akunKode) { keputusan = "REVIEW"; alasan = `Rekening belum ada di Pengaturan: ${!dari ? t.rekening : t.rekeningKe}`; hit.review++; }
    else if (dari.akunKode === ke.akunKode) { keputusan = "TIDAK_INPUT"; alasan = `Kedua rekening berakun sama (${dari.akunKode}): tidak memengaruhi ${utama.nama}`; hit.tidakInput++; }
    else { keputusan = "INPUT"; alasan = `Pindah ${dari.akunKode} ke ${ke.akunKode}`; hit.input++; }
    await tx.transaksi.update({ where: { id: t.id }, data: { keputusan, alasan, pemilikRekening: dari?.pemilik ?? null } });
  }
  for (const { trx, h } of hitungan) {
    await tx.transaksi.update({
      where: { id: trx.id },
      data: {
        keputusan: h.keputusan, alasan: h.alasan.slice(0, 190), pemilikRekening: h.pemilikRekening, projectBaku: h.projectBaku, proyekId: h.proyekId,
        hutangJenis: h.hutang?.jenis ?? null, hutangKata: h.hutang?.kata ?? null,
      },
    });
  }
  return hit;
}

// ---------------------------------------------------------------- jurnal berkala (sewa, penyusutan, dana)

/** Kontrak sewa: pembayaran di muka di bulan mulai, lalu amortisasi per bulan; beban bisa dibagi menurut Aturan Alokasi. */
async function jurnalSewa(tx: Tx, e: Lingkungan, bulan: string, pendapatan: Map<string, number>): Promise<SpecLini[]> {
  const specs: SpecLini[] = [];
  const P = e.k.P;
  let urut = 0;
  for (const s of await tx.sewa.findMany({ orderBy: [{ mulai: "asc" }, { id: "asc" }] })) {
    if (s.bulan <= 0) continue;
    const ke = selisihBulan(s.mulai, bulan), total = bulatkan(Number(s.total)), cid = s.companyId;
    const spec = (uraian: string, debit: string, kredit: string, n: number, tanggal: Date): SpecLini => ({
      companyId: cid, tanggal, uraian, sumber: "OTOMATIS", sumberId: `otomatis-${uraian}`.slice(0, 190), urutDalamSumber: ++urut,
      baris: [{ akunKode: debit, debit: n, kredit: 0 }, { akunKode: kredit, debit: 0, kredit: n }],
    });
    if (ke === 0 && total > 0) specs.push(spec(`Hak pakai ${s.nama} (sewa dibayar di muka)`, P("SEWA_DIMUKA", cid), s.akunBayar || P("MODAL_PEMILIK", cid), total, awalBulanIni(bulan)));
    if (ke >= 0 && ke < s.bulan) {
      const n = bulatkan(total / s.bulan);
      if (n <= 0) continue;
      const beban = P("BEBAN_SEWA", cid);
      const amortisasi = spec(`Amortisasi sewa ${s.nama}`, beban, P("SEWA_DIMUKA", cid), n, akhirBulan(bulan));
      const aturan = s.aturanId ? e.k.aturan.get(s.aturanId) : null;
      specs.push(...(berlaku(aturan, bulan) ? bagikanSpec(amortisasi, aturan, pendapatan, (a) => a === beban, P) : [amortisasi]));
    }
  }
  return specs;
}

/** Penyusutan semua aset, per lini. Aset bersama dibagi menurut porsi; sisa pembulatan ke pemilik. Aset awal mulai bulan perolehan, aset dari transaksi bulan berikutnya. */
async function jurnalSusut(tx: Tx, e: Lingkungan, bulan: string): Promise<SpecLini[]> {
  const total = new Map<string, number>(), alokasi = new Map<string, number>();
  const tambah = (m: Map<string, number>, id: string, n: number) => m.set(id, (m.get(id) ?? 0) + n);
  for (const a of await tx.aset.findMany({ include: { porsi: true } })) {
    const susut = susutBulanIni({ tanggal: a.tanggalPerolehan, harga: Number(a.harga), umur: a.umurBulan, residu: Number(a.nilaiResidu), otomatis: a.sumber === "OTOMATIS", metode: a.metode }, bulan);
    if (susut <= 0) continue;
    const bersama = a.porsi.some((p) => p.companyId !== a.companyId);
    let sisa = susut;
    for (const p of a.porsi.filter((x) => x.companyId !== a.companyId)) {
      const bagian = (susut * Number(p.persen)) / 100;
      tambah(total, p.companyId, bagian); tambah(alokasi, p.companyId, bagian);
      sisa -= bagian;
    }
    tambah(total, a.companyId, sisa);
    if (bersama) tambah(alokasi, a.companyId, sisa);
  }
  return [...total].flatMap(([cid, n]): SpecLini[] => {
    const susut = bulatkan(n), bagian = Math.min(bulatkan(alokasi.get(cid) ?? 0), susut);
    if (susut <= 0) return [];
    return [{ companyId: cid, tanggal: akhirBulan(bulan), uraian: "Penyusutan aset tetap", sumber: "OTOMATIS", sumberId: "otomatis-penyusutan", urutDalamSumber: 100, alokasi: bagian > 0 ? "aset bersama" : null,
      baris: [{ akunKode: e.k.P("BEBAN_SUSUT", cid), debit: susut, kredit: 0, ...(bagian > 0 ? { alokasi: bagian } : {}) }, { akunKode: e.k.P("AKUM_SUSUT", cid), debit: 0, kredit: susut }] }];
  });
}

// ---------------------------------------------------------------- hitung ulang

export type HasilHitung = {
  bulan: string; jurnal: number; perLini: Record<string, number>;
  pindahAkun: { input: number; tidakInput: number; review: number }; pemasukan: { input: number; tidakInput: number; review: number }; pengeluaran: { input: number; tidakInput: number; review: number };
  dana: Dana; tertahan: number; belumDiproses: number; direview: number; tidakDicatat: number; dilewati: string[];
};

export class SemuaTerkunci extends Error {}

/** Lini yang tidak boleh ditulis pada bulan itu: terkunci, atau bulannya sudah terangkum dalam saldo awal lini itu. */
async function liniDilewati(tx: Tx, bulan: string, mulai: Map<string, string>) {
  const dikunci = await liniTerkunci(bulan, tx as unknown as PrismaClient);
  const sebelumMulai = new Set([...mulai].filter(([, m]) => bulan < m).map(([id]) => id));
  return { dikunci, dilewati: new Set([...dikunci, ...sebelumMulai]) };
}

/** Membuat ulang jurnal semua lini untuk satu bulan. */
export async function bangunUlang(bulan: string): Promise<HasilHitung> {
  return prisma.$transaction(async (tx) => {
    await tx.periode.upsert({ where: { bulan }, update: {}, create: { bulan } });
    const mulaiLini = await bulanMulaiLini(tx);
    const { dikunci, dilewati } = await liniDilewati(tx, bulan, mulaiLini);
    const e = await muatLingkungan(tx);
    const { utama, semua, k } = e;
    const dibuku = semua.filter((c) => !dilewati.has(c.id));
    if (!dibuku.length) throw new SemuaTerkunci(dikunci.size ? `Periode ${bulan} sudah dikunci.` : `Bulan ${bulan} sudah terangkum dalam saldo awal, jadi tidak dihitung ulang.`);
    const utamaDibuku = !dilewati.has(utama.id);
    const boleh = (id: string) => !dilewati.has(id);

    // Saldo awal dipasang ulang pada bulan mulai tiap lini.
    for (const c of dibuku) if (mulaiLini.get(c.id) === bulan) await pasangSaldoAwal(tx, c.id, k.P, utama.id);

    const hitungan = await klasifikasiBulan(tx, k, bulan);
    const pindah = utamaDibuku ? await simpanKeputusan(tx, e, bulan, hitungan) : { input: 0, tidakInput: 0, review: 0 };
    const trans = await olahTransaksi(tx, e, bulan, hitungan, utamaDibuku, true);

    // Aset dari semua bulan sampai bulan ini disinkronkan dulu, supaya penyusutan tidak bergantung urutan hitung ulang antarbulan.
    for (const b of BULAN_PENCATATAN) {
      if (b > bulan) break;
      if (b === bulan) { await sinkronAset(tx, e, b, trans.aset, dilewati); continue; }
      const lewat = (await liniDilewati(tx, b, mulaiLini)).dilewati;
      const lalu = await olahTransaksi(tx, e, b, await klasifikasiBulan(tx, k, b), true, false);
      await sinkronAset(tx, e, b, lalu.aset, lewat);
    }

    const specs: SpecLini[] = [...trans.specs];
    const tambah = (cid: string, daftar: Omit<SpecLini, "companyId">[]) => specs.push(...daftar.map((s) => ({ ...s, companyId: cid })));
    for (const c of semua) {
      // PPN dari faktur pajak, entri Jurnal Umum manual, dan catatan hutang manual.
      tambah(c.id, await jurnalFaktur(tx, { ...c, utama: c.id === utama.id }, bulan, k.P, k.rekening));
      for (const { aturanId, ...s } of await jurnalKoreksi(tx, c.id, bulan)) {
        const aturan = aturanId ? k.aturan.get(aturanId) : null;
        const labaRugi = (a: string) => ["PENDAPATAN", "HPP", "BEBAN", "PENDAPATAN_LAIN", "BEBAN_LAIN"].includes(k.info.get(a)?.kelompok ?? "");
        specs.push(...(berlaku(aturan, bulan) ? bagikanSpec({ ...s, companyId: c.id }, aturan, trans.pendapatan, labaRugi, k.P) : [{ ...s, companyId: c.id }]));
      }
      if (c.fiturHutang) tambah(c.id, await jurnalHutangManual(tx, c.id, bulan, k.P));
      // HPP penjualan produk (rata-rata tertimbang dari nota pembelian dan penjualan).
      if (c.fiturPersediaan && !c.teknis) {
        const hpp = (await hitungHpp(tx, c.id)).hppBulan[bulan] ?? 0;
        if (hpp > 0) specs.push({ companyId: c.id, tanggal: akhirBulan(bulan), uraian: "HPP penjualan produk (rata-rata tertimbang)", sumber: "OTOMATIS", sumberId: "otomatis-hpp", urutDalamSumber: 101,
          baris: [{ akunKode: k.P("HPP_PENJUALAN", c.id), debit: hpp, kredit: 0 }, { akunKode: k.P("PERSEDIAAN", c.id), debit: 0, kredit: hpp }] });
      }
    }
    specs.push(...(await jurnalSewa(tx, e, bulan, trans.pendapatan)));
    specs.push(...(await jurnalSusut(tx, e, bulan)));

    // Hanya lini utama: dana di rekening lain yang terpakai, dan pengakuan proyek.
    const dana = await hitungDana(tx, k, bulan);
    if (utamaDibuku) {
      const n = bulatkan(dana.terpakai);
      // Konsep dompet: kredit pengeluaran dompet sudah langsung ke kas, jadi tidak ada pemindahan modal pemilik.
      if (!k.dompet && n > 0) {
        const uraian = `Dana ${utama.nama} di rekening lain terpakai`;
        specs.push({ companyId: utama.id, tanggal: akhirBulan(bulan), uraian, sumber: "OTOMATIS", sumberId: `otomatis-${uraian}`, urutDalamSumber: 102,
          baris: [{ akunKode: k.P("MODAL_PEMILIK", utama.id), debit: n, kredit: 0 }, { akunKode: k.P("KAS", utama.id), debit: 0, kredit: n }] });
      }
      if (utama.fiturProyek) tambah(utama.id, jurnalProyek(await hitungProyek(tx, k, bulan), bulan, k).map((s) => ({ ...s, urutDalamSumber: 200 + s.urutDalamSumber })));
    }

    // Simpan: hapus jurnal turunan lini yang boleh ditulis, buat ulang. Jurnal selalu jatuh di bulannya sendiri.
    const batasAwal = awalBulanIni(bulan).getTime(), batasAkhir = akhirBulan(bulan).getTime();
    const perLini: Record<string, number> = {};
    for (const c of semua) {
      if (!boleh(c.id)) continue;
      await tx.jurnal.deleteMany({ where: { companyId: c.id, periode: bulan, sumber: { in: SUMBER_DITURUNKAN }, dibekukan: false } });
      const milik = specs.filter((s) => s.companyId === c.id);
      for (const s of milik) s.tanggal = new Date(Math.min(Math.max(s.tanggal.getTime(), batasAwal), batasAkhir));
      milik.forEach(cekSeimbang);
      milik.sort((a, b) => a.tanggal.getTime() - b.tanggal.getTime() || URUT_SUMBER[a.sumber] - URUT_SUMBER[b.sumber] || a.urutDalamSumber - b.urutDalamSumber);
      let n = 0;
      for (const s of milik) {
        n++;
        await tx.jurnal.create({ data: {
          periode: bulan, nomor: `${c.prefixNomor || "JRN"}-${String(n).padStart(3, "0")}`, tanggal: s.tanggal, uraian: s.uraian, sumber: s.sumber, sumberId: s.sumberId, companyId: c.id, alokasi: s.alokasi ?? null,
          baris: { create: s.baris.map((b, i) => ({ urut: i + 1, akunKode: b.akunKode, debit: b.debit, kredit: b.kredit, proyekId: b.proyekId ?? null, alokasi: b.alokasi ?? 0 })) },
        } });
      }
      perLini[c.id] = n;
    }

    const hitung = (arah: string) => {
      const x = hitungan.filter(({ trx }) => trx.arah === arah);
      return { input: x.filter(({ h }) => h.keputusan === "INPUT").length, tidakInput: x.filter(({ h }) => h.keputusan === "TIDAK_INPUT").length, review: x.filter(({ h }) => h.keputusan === "REVIEW").length };
    };
    return {
      bulan, jurnal: Object.values(perLini).reduce((a, b) => a + b, 0), perLini,
      pindahAkun: pindah, pemasukan: hitung("MASUK"), pengeluaran: hitung("KELUAR"), dana,
      tertahan: trans.tertahan, belumDiproses: trans.belumDiproses, direview: trans.direview, tidakDicatat: trans.tidakDicatat,
      dilewati: [...dikunci],
    };
  }, { timeout: 180000 });
}

// ---------------------------------------------------------------- kunci bulan per lini

/** Alasan sebuah bulan belum boleh dikunci (kosong = boleh): transaksi Menunggu Klasifikasi atau belum diproses. */
export async function hambatanKunci(bulan: string): Promise<string | null> {
  const { mulai, berikut } = rentang(bulan);
  const [tertahan, belum] = await Promise.all([
    prisma.transaksi.count({ where: { tanggal: { gte: mulai, lt: berikut }, companyStatus: "TERTAHAN", keputusan: { not: "INPUT" } } }),
    prisma.transaksi.count({ where: { tanggal: { gte: mulai, lt: berikut }, keputusan: null, arah: { in: ["MASUK", "KELUAR"] } } }),
  ]);
  if (tertahan > 0) return `${tertahan} transaksi bulan ini masih Menunggu Klasifikasi (lini belum jelas). Tentukan lininya atau pakai Alokasi dulu di menu Jurnal Umum.`;
  if (belum > 0) return `${belum} transaksi bulan ini belum diproses. Klik Sinkron dulu.`;
  return null;
}

export async function kunciBulan(companyId: string, bulan: string): Promise<void> {
  const lini = await muatLini();
  const c = lini.find((x) => x.id === companyId);
  if (!c || c.teknis) throw new Error("Lini ini tidak dikunci terpisah.");
  if (c.id !== pilihUtama(lini)?.id) {
    const h = await hambatanKunci(bulan);
    if (h) throw new Error(h);
    if (!(await liniTerkunci(bulan)).has(companyId)) await bangunUlang(bulan);
  }
  await prisma.$transaction(async (tx) => {
    await tx.periode.upsert({ where: { bulan }, update: {}, create: { bulan } });
    await tx.periodeCompany.upsert({ where: { companyId_bulan: { companyId, bulan } }, update: { status: "TERKUNCI", dikunciPada: new Date() }, create: { companyId, bulan, status: "TERKUNCI", dikunciPada: new Date() } });
    await tx.jurnal.updateMany({ where: { companyId, periode: bulan }, data: { dibekukan: true } });
  });
}

export async function bukaKunciBulan(companyId: string, bulan: string): Promise<void> {
  const tahun = Number(bulan.slice(0, 4));
  if (await prisma.tutupBuku.findFirst({ where: { companyId, tahun: { gte: tahun } } })) throw new Error(`Tahun ${tahun} sudah ditutup buku. Batalkan tutup buku dulu.`);
  await prisma.$transaction(async (tx) => {
    await tx.periodeCompany.upsert({ where: { companyId_bulan: { companyId, bulan } }, update: { status: "TERBUKA", dikunciPada: null }, create: { companyId, bulan } });
    await tx.jurnal.updateMany({ where: { companyId, periode: bulan, sumber: { notIn: ["SALDO_AWAL", "TUTUP_BUKU"] } }, data: { dibekukan: false } });
  });
}

export { bagiAturan, jadiAturan, type Aturan };

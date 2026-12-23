// Pemilah LINI LAIN: menentukan lini tiap transaksi yang tidak diklaim lini utama, dan akun lawannya. Tanpa menulis apa pun.
// Urutan: pilihan manual, refund, aturan alokasi, awalan kategori, kamus lini, rekening milik satu lini, selain itu Menunggu Klasifikasi.
// Semua yang khas perusahaan (awalan kategori, kata penanda refund, penerima alokasi) dibaca dari Pengaturan.
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { rentang, bulanDariTanggal } from "@/lib/periode";
import { muatPetaLini, pilihNilai, type PetaLini } from "@/lib/ketetapan-lini";
import { akunBelumPasti, cariKataKunci, kategoriUmum, type KataKunci } from "@/lib/kata-kunci";
import { cariHutang, berlakuDiLini, type KataHutang } from "@/lib/hutang";
import { kunci, muatKonteks, peranCocok, type Konteks } from "@/lib/aturan";
import { bagiNominal, berlaku, type Aturan } from "@/lib/alokasi";
import { ID_BELUM, type Lini } from "@/lib/company";

export { bagiNominal };
type Tx = Prisma.TransactionClient | PrismaClient;
const bulatkan = (n: number) => Math.round(n * 100) / 100;

export type StatusCompany = "UTAMA" | "PASTI" | "LINI" | "KATEGORI" | "MANUAL" | "ALOKASI" | "TERTAHAN";

type Rek = { pemilik: string; mode: string; companyId: string | null; boleh: Set<string> };
type Kat = { companyId: string | null; akun: string | null; kategoriAset: boolean; alokasi: boolean; porsi: string | null; akunPer: Map<string, string>; aturanId: string | null };
type KatMasuk = { akun: string | null; companyId: string | null; porsi: string | null; aturanId: string | null };
export type KonteksLain = {
  k: Konteks;
  rek: Map<string, Rek>; keluar: Map<string, Kat>; masuk: Map<string, KatMasuk>;
  umurBawaan: number; petaLini: PetaLini; lini: Map<string, Lini>; penerima: string[];
  kataHutang: KataHutang[]; kataKunci: KataKunci[];
  kategoriRefund: Set<string>; kategoriRetur: Set<string>; kataDeposito: string; tidakDicatatSemua: boolean;
};

const daftarKata = (v: string | undefined, pemisah: string) => (v ?? "").split(pemisah).map((x) => x.trim().toLowerCase()).filter(Boolean);

export async function muatKonteksLain(tx: Tx, k?: Konteks): Promise<KonteksLain> {
  const dasar = k ?? (await muatKonteks(tx));
  const [rek, kam, ket, hut, kata] = await Promise.all([tx.rekening.findMany(), tx.kamusKategori.findMany({ include: { akunPerCompany: true } }), tx.ketetapan.findMany(), tx.kataKunciHutang.findMany({ where: { aktif: true } }), tx.aturanPengecualian.findMany({ where: { aktif: true } })]);
  const nilai = new Map(ket.map((x) => [x.kunci, x.nilai]));
  return {
    k: dasar,
    rek: new Map(rek.map((r) => [kunci(r.nama), { pemilik: r.pemilik, mode: r.mode, companyId: r.pemilik === "UTAMA" ? dasar.utama.id : r.companyId, boleh: new Set(r.companyBoleh.split(",").map((x) => x.trim()).filter(Boolean)) }])),
    keluar: new Map(kam.filter((x) => x.arah === "KELUAR").map((x) => [kunci(x.nama), { companyId: x.companyId, akun: x.akunCompanyKode, kategoriAset: x.kategoriAset, alokasi: x.alokasi, porsi: x.porsiLini, aturanId: x.aturanId, akunPer: new Map(x.akunPerCompany.map((a) => [a.companyId, a.akunKode])) }])),
    masuk: new Map(kam.filter((x) => x.arah === "MASUK").map((x) => [kunci(x.nama), { akun: x.akunKode, companyId: x.companyId, porsi: x.porsiLini, aturanId: x.aturanId }])),
    umurBawaan: Number(nilai.get("umur_bulan") ?? 60),
    petaLini: await muatPetaLini(tx),
    lini: new Map(dasar.semuaLini.map((c) => [c.id, c])),
    penerima: dasar.semuaLini.filter((c) => c.aktif && !c.teknis && c.id !== dasar.utama.id && c.ikutAlokasi).map((c) => c.id),
    kataHutang: hut.map((h) => ({ kata: kunci(h.kataKunci), jenis: h.jenis, lini: h.lini })),
    kataKunci: kata.map((x) => ({ kata: kunci(x.kataKunci), tindakan: x.tindakan, akunKode: x.akunKode, alasan: x.alasan, lini: x.lini })),
    kategoriRefund: new Set(daftarKata(nilai.get("kategori_refund"), "|")),
    kategoriRetur: new Set(daftarKata(nilai.get("kategori_retur"), "|")),
    kataDeposito: kunci(nilai.get("kata_deposito")),
    tidakDicatatSemua: nilai.get("kata_tidak_dicatat_semua_lini") === "1",
  };
}

/** Jenis "menunggu" (hanya untuk status TERTAHAN): mengapa lini bisnis transaksi belum bisa ditentukan. */
export type JenisTunggu = "PROYEK" | "REKENING_BERSAMA" | "KATEGORI_BARU" | "TIDAK_SESUAI";
export type Penentuan = {
  companyId: string; status: StatusCompany; alasan: string; jenis?: JenisTunggu; lini?: string[]; persen?: Map<string, number>;
  aturan?: Aturan; // pembagian memakai Aturan Alokasi
};

/** Porsi tetap dari isian kamus ("a:40,b:60") menjadi peta lini -> persen. Null bila kosong atau rusak (kembali ke porsi pendapatan). */
export function bacaPorsi(v: string | null | undefined): Map<string, number> | null {
  const m = new Map<string, number>();
  for (const x of (v ?? "").split(",").map((y) => y.trim()).filter(Boolean)) {
    const [id, p] = x.split(":"); const n = Number(p);
    if (!id || !Number.isFinite(n) || n < 0) return null;
    m.set(id.trim().toLowerCase(), n);
  }
  return m.size && Math.abs([...m.values()].reduce((a, b) => a + b, 0) - 100) < 0.005 ? m : null;
}

/** Daftar lini dari isian kamus ("a,b"): hanya yang dikenal, tanpa lini utama. Dua lini atau lebih = dibagi. */
const daftarLini = (v: string | null | undefined, ada: (id: string) => boolean): string[] => [...new Set((v ?? "").split(",").map((x) => x.trim()).filter((x) => x && ada(x)))];

/** Lini pemilik satu rekening: SATU = lininya; BERSAMA = belum diketahui (null). */
const pemilikRekening = (r: Rek | undefined): string | null => (r && r.mode === "SATU" && r.companyId ? r.companyId : null);
/** Lini hasil penentuan harus termasuk yang boleh memakai rekening bersama; bila tidak, ditahan. */
const bolehDipakai = (r: Rek | undefined, companyId: string) => !r || r.mode !== "BERSAMA" || r.boleh.size === 0 || r.boleh.has(companyId);

export type TrxCompany = {
  id: string; tanggal: Date; arah: string; kategori: string | null; uraian: string; rekening: string; rekeningKe: string | null;
  nominal: Prisma.Decimal; mataUang: string; keputusan: string | null; companyManual: string | null; akunDebitKode: string | null; akunKreditKode: string | null;
};

/** Lini yang awalan kategorinya cocok dengan nama kategori pemasukan. */
export function liniBerawalan(c: KonteksLain, kategori: string | null | undefined): Lini | undefined {
  const nama = kunci(kategori);
  return [...c.lini.values()].find((l) => l.id !== c.k.utama.id && !!l.awalanKategori && nama.startsWith(l.awalanKategori.toLowerCase()));
}

/** Refund: lini asal dibaca dari kata penanda tiap lini; tanpa penanda masuk ke lini penampung. */
function liniRefund(c: KonteksLain, t: TrxCompany): { lini: Lini; dugaan: boolean } | null {
  if (!c.kategoriRefund.has(kunci(t.kategori)) || (c.kataDeposito && kunci(t.uraian).includes(c.kataDeposito))) return null;
  const teks = `${t.uraian} ${t.rekening}`.toLowerCase();
  const calon = [...c.lini.values()].filter((l) => l.id !== c.k.utama.id && !l.teknis);
  const kena = calon.find((l) => daftarKata(l.kataRefund, ",").some((w) => teks.includes(w)));
  if (kena) return { lini: kena, dugaan: false };
  const penampung = calon.find((l) => l.penampungRefund);
  return penampung ? { lini: penampung, dugaan: true } : null;
}

/** Menentukan lini satu transaksi MASUK/KELUAR yang tidak diklaim lini utama. */
export function tentukanCompany(c: KonteksLain, t: TrxCompany): Penentuan {
  const rek = c.rek.get(kunci(t.rekening));
  const ada = (id: string) => c.lini.has(id) && id !== c.k.utama.id;
  const nm = (id: string) => c.lini.get(id)?.nama ?? id;
  if (t.companyManual) {
    if (t.companyManual === "ALOKASI") return { companyId: ID_BELUM, status: "ALOKASI", alasan: `Dibagi menurut porsi pendapatan ${c.penerima.map(nm).join(" dan ")}`, lini: c.penerima };
    if (ada(t.companyManual)) return { companyId: t.companyManual, status: "MANUAL", alasan: "Pilihan manual" };
  }
  const tertahan = (alasan: string, jenis: JenisTunggu): Penentuan => ({ companyId: ID_BELUM, status: "TERTAHAN", alasan, jenis });
  const periksa = (id: string, status: StatusCompany, alasan: string): Penentuan =>
    bolehDipakai(rek, id) ? { companyId: id, status, alasan } : tertahan(`${alasan}, tetapi rekening ${t.rekening} tidak untuk ${nm(id)}`, "TIDAK_SESUAI");
  const dariRekening = pemilikRekening(rek);
  const bagiLini = (lini: string[], alasan: string, porsi?: string | null): Penentuan => {
    const tetap = bacaPorsi(porsi);
    if (tetap && lini.length >= 2 && lini.every((l) => tetap.has(l)) && tetap.size === lini.length)
      return { companyId: ID_BELUM, status: "ALOKASI", alasan: `${alasan}: porsi tetap ${lini.map((l) => `${nm(l)} ${tetap.get(l)}%`).join(", ")}`, lini, persen: tetap };
    return { companyId: ID_BELUM, status: "ALOKASI", alasan: `${alasan}: dibagi menurut porsi pendapatan ${lini.map(nm).join(" + ")}`, lini };
  };
  const menurutAturan = (id: string | null | undefined): Penentuan | null => {
    const a = id ? c.k.aturan.get(id) : null;
    if (!berlaku(a, bulanDariTanggal(t.tanggal)) || a.lini.includes(c.k.utama.id)) return null;
    return { companyId: ID_BELUM, status: "ALOKASI", alasan: `Aturan alokasi "${a.nama}"`, lini: a.lini, ...(a.dasar === "PERSEN" ? { persen: a.persen } : {}), aturan: a };
  };
  // Kategori dengan satu lini = ke lini itu; dua lini atau lebih = dibagi.
  const dariKategori = (v: string | null | undefined, nama: string, porsi?: string | null): Penentuan | null => {
    const lini = daftarLini(v, ada);
    if (lini.length === 1) return periksa(lini[0], "KATEGORI", `Kategori ${nama}`);
    return lini.length >= 2 ? bagiLini(lini, `Kategori ${nama}`, porsi) : null;
  };

  const refund = liniRefund(c, t);
  if (refund) return periksa(refund.lini.id, "KATEGORI", `Refund: ${refund.dugaan ? "dugaan " : ""}lini ${refund.lini.nama}`);

  if (t.arah === "MASUK") {
    const nama = t.kategori ?? "";
    const berawalan = liniBerawalan(c, nama);
    const lini = c.masuk.get(kunci(nama));
    const aturan = menurutAturan(lini?.aturanId); if (aturan) return aturan;
    if (berawalan) return periksa(berawalan.id, "LINI", `Lini bisnis ${nama}`);
    if (peranCocok(c.k.P, lini?.akun, "UANG_MUKA")) return tertahan(`Proyek milik perorangan (${nama}): lini belum ditentukan`, "PROYEK");
    const dariKamus = dariKategori(lini?.companyId, nama, lini?.porsi); if (dariKamus) return dariKamus;
    if (dariRekening && ada(dariRekening)) return { companyId: dariRekening, status: "PASTI", alasan: `Rekening ${t.rekening} milik satu lini` };
    return tertahan(`${nama || "Pemasukan"} di rekening bersama ${t.rekening}: lini belum jelas`, "REKENING_BERSAMA");
  }
  const kat = c.keluar.get(kunci(t.kategori));
  const aturan = menurutAturan(kat?.aturanId); if (aturan) return aturan;
  const dariKamus = dariKategori(kat?.companyId, String(t.kategori), kat?.porsi); if (dariKamus) return dariKamus;
  if (dariRekening && ada(dariRekening)) return { companyId: dariRekening, status: "PASTI", alasan: `Rekening ${t.rekening} milik satu lini` };
  // Kategori bertanda Alokasi: dibagi ke semua lini penerima alokasi menurut porsi pendapatan.
  if (kat?.alokasi && c.penerima.length) return bagiLini(c.penerima, `Kategori ${t.kategori} bertanda Alokasi`);
  return kat ? tertahan(`Kategori ${t.kategori} di rekening bersama ${t.rekening}: lini belum jelas`, "REKENING_BERSAMA") : tertahan(`Kategori ${t.kategori ?? "(kosong)"} belum ada di Kamus`, "KATEGORI_BARU");
}

export type Lawan = { akun: string; kapitalisasi: boolean; alasan: string; hutang?: KataHutang; dariKamus?: boolean; tidakDicatat?: boolean };

/** Akun lawan di buku lini: MASUK -> akun kredit, KELUAR -> akun debit. */
export function akunLawan(c: KonteksLain, t: TrxCompany, companyId?: string): Lawan {
  const P = c.k.P, info = companyId ? c.lini.get(companyId) : undefined;
  // Hanya kata kunci yang berlaku di lini ini.
  const kataHutang = info?.fiturHutang === false ? [] : c.kataHutang.filter((x) => berlakuDiLini(x.lini, companyId));
  const kataKunci = c.kataKunci.filter((x) => berlakuDiLini(x.lini, companyId));
  const nominal = Number(t.nominal);
  const lewatKata = (kena: KataKunci | null): Lawan | null => {
    if (kena?.tindakan === "AKUN" && kena.akunKode) return { akun: kena.akunKode, kapitalisasi: t.arah === "KELUAR" && peranCocok(P, kena.akunKode, "ASET_TETAP", companyId) && info?.fiturAset !== false, alasan: `Kata kunci "${kena.kata}": ${kena.alasan}` };
    if (kena?.tindakan === "TIDAK_INPUT" && c.tidakDicatatSemua) return { akun: "", kapitalisasi: false, tidakDicatat: true, alasan: `Kata kunci "${kena.kata}": tidak dicatat` };
    return null;
  };
  if (t.arah === "MASUK") {
    if (t.akunKreditKode) return { akun: t.akunKreditKode, kapitalisasi: false, alasan: "Akun pilihan manual" };
    const pinjam = cariHutang(kataHutang, "MASUK", t.uraian);
    if (pinjam) return { akun: P("UTANG_PINJAMAN", companyId), kapitalisasi: false, alasan: `Dicatat sebagai hutang (kata kunci "${pinjam.kata}")`, hutang: pinjam };
    const nama = t.kategori ?? "";
    if (c.kategoriRetur.has(kunci(nama))) return { akun: P("RETUR", companyId), kapitalisasi: false, alasan: "Dana refund diterima: mengurangi retur" };
    if (liniBerawalan(c, nama)) return { akun: P("PENJUALAN", companyId), kapitalisasi: false, alasan: "Penjualan produk (bruto)" };
    const lini = c.masuk.get(kunci(nama));
    if (peranCocok(P, lini?.akun, "UANG_MUKA")) return { akun: P("TUNGGU_MASUK", companyId), kapitalisasi: false, alasan: "Penerimaan proyek menunggu klasifikasi" };
    const kena = !lini || kategoriUmum(nama) ? cariKataKunci(kataKunci, "MASUK", t.uraian, c.k.info) : null;
    return lewatKata(kena) ?? { akun: lini?.akun ?? P("PENDAPATAN_LAIN", companyId), kapitalisasi: false, alasan: "Pendapatan lain-lain" };
  }
  if (t.akunDebitKode) return { akun: t.akunDebitKode, kapitalisasi: false, alasan: "Akun pilihan manual" };
  const bayar = cariHutang(kataHutang, "KELUAR", t.uraian);
  if (bayar) return { akun: P("UTANG_PINJAMAN", companyId), kapitalisasi: false, alasan: `Dicatat sebagai pembayaran hutang (kata kunci "${bayar.kata}")`, hutang: bayar };
  const kat = c.keluar.get(kunci(t.kategori));
  // Pengembalian deposito bukan retur penjualan: menunggu keputusan.
  if (c.kategoriRefund.has(kunci(t.kategori)) && c.kataDeposito && kunci(t.uraian).includes(c.kataDeposito)) return { akun: P("TUNGGU_KELUAR", companyId), kapitalisasi: false, alasan: "Pengembalian deposito: menunggu keputusan" };
  // Filter kedua sesudah kamus: bila kamus lini ini tidak memberi akun pasti.
  const akunKamus = (companyId ? kat?.akunPer.get(companyId) : undefined) ?? kat?.akun;
  const kena = !kat || kategoriUmum(t.kategori) || (!kat.kategoriAset && akunBelumPasti(akunKamus, P, companyId)) ? cariKataKunci(kataKunci, "KELUAR", t.uraian, c.k.info) : null;
  const dariKata = lewatKata(kena); if (dariKata) return dariKata;
  if (kat?.kategoriAset) {
    return info?.fiturAset !== false && nominal >= pilihNilai(c.k.batasAset, c.petaLini, companyId, "batas_aset")
      ? { akun: P("ASET_TETAP", companyId), kapitalisasi: true, alasan: "Aset perorangan dikapitalisasi" }
      : { akun: P("PERLENGKAPAN", companyId), kapitalisasi: false, alasan: "Di bawah batas aset" };
  }
  return { akun: kat?.akun ?? P("TUNGGU_KELUAR", companyId), kapitalisasi: false, dariKamus: true, alasan: kat?.akun ? "Menurut kamus" : "Kategori belum punya akun: Menunggu Klasifikasi" };
}

export type Pilahan = {
  pn: Penentuan; lawan: Lawan;
  bagian: { companyId: string; nominal: number; akun: string }[]; // yang benar-benar dibukukan
  tidakDicatat: number;
};

/** Hasil lengkap satu transaksi di lini lain: penentuan, akun, dan bagian tiap lini. `nominal` sudah dalam Rupiah. */
export function pilahLain(c: KonteksLain, t: TrxCompany, nominal: number, pendapatan: Map<string, number>, bernota: boolean): Pilahan {
  const pn = tentukanCompany(c, t);
  const lawan = akunLawan(c, t, pn.companyId);
  if (t.arah === "KELUAR" && bernota) { lawan.akun = c.k.P("PERSEDIAAN", pn.companyId); lawan.kapitalisasi = false; lawan.dariKamus = false; lawan.tidakDicatat = false; lawan.alasan = "Pembelian persediaan (Nota Pembelian)"; }
  const bagian: [string, number][] = pn.status === "ALOKASI" ? bagiNominal(pn.lini?.length ? pn.lini : c.penerima, nominal, pendapatan, pn.persen) : [[pn.companyId, nominal]];
  // Kamus per lini: akun pengeluaran diambil dari kamus lini itu. Bila kategori sudah diatur per lini, lini tanpa akun = tidak dicatat di lini itu;
  // kategori yang belum diatur per lini sama sekali (tetapi punya akun bawaan) berlaku untuk semua lini.
  // Tidak berlaku untuk akun pilihan manual, dan penampung "belum" tetap memakai akun penampung.
  const katKamus = t.arah === "KELUAR" && !t.akunDebitKode && !lawan.hutang ? c.keluar.get(kunci(t.kategori)) : undefined;
  const hasil: Pilahan["bagian"] = [];
  let tidakDicatat = 0;
  for (const [companyId, n] of bagian) {
    if (n <= 0) continue;
    // Aturan Alokasi: total sesudah dibagi harus sama, jadi lini tanpa akun khusus memakai akun bawaan kategori.
    if (lawan.tidakDicatat || (!pn.aturan && katKamus && companyId !== ID_BELUM && !(katKamus.akunPer.size === 0 && katKamus.akun) && !katKamus.akunPer.has(companyId))) { tidakDicatat++; continue; }
    hasil.push({ companyId, nominal: n, akun: lawan.dariKamus && katKamus && companyId !== ID_BELUM ? katKamus.akunPer.get(companyId) ?? lawan.akun : lawan.akun });
  }
  return { pn, lawan, bagian: hasil, tidakDicatat };
}

/**
 * Pendapatan bulan itu per lini; dasar pembagian "porsi pendapatan".
 * Lini berawalan kategori: jumlah kategori berawalan itu. Lini lain: pemasukan yang pasti miliknya.
 * Pemasukan yang justru dibagi lewat Aturan Alokasi tidak ikut menjadi dasar.
 */
export function pendapatanPerLini(c: KonteksLain, baris: TrxCompany[], diUtama: (t: TrxCompany) => boolean): Map<string, number> {
  const hasil = new Map<string, number>();
  const tambah = (id: string, n: number) => hasil.set(id, (hasil.get(id) ?? 0) + n);
  for (const t of baris) {
    if (t.arah !== "MASUK") continue;
    const kat = c.masuk.get(kunci(t.kategori));
    if (kat?.aturanId) continue;
    if (diUtama(t)) {
      const kelompok = kat?.akun ? c.k.info.get(kat.akun)?.kelompok : undefined;
      if (kelompok === "PENDAPATAN" || peranCocok(c.k.P, kat?.akun, "UANG_MUKA")) tambah(c.k.utama.id, Number(t.nominal));
      continue;
    }
    const berawalan = liniBerawalan(c, t.kategori);
    if (berawalan) { tambah(berawalan.id, Number(t.nominal)); continue; }
    const pn = tentukanCompany(c, t);
    if (pn.status !== "ALOKASI" && pn.companyId !== ID_BELUM && !c.lini.get(pn.companyId)?.awalanKategori) tambah(pn.companyId, Number(t.nominal));
  }
  return hasil;
}

/** Pendapatan per lini satu bulan menurut keputusan tersimpan (untuk pratinjau di Pengaturan). */
export async function pendapatanBulan(tx: Tx, bulan: string, c?: KonteksLain): Promise<Map<string, number>> {
  const { mulai, berikut } = rentang(bulan);
  const t = await tx.transaksi.findMany({ where: { arah: "MASUK", tanggal: { gte: mulai, lt: berikut } } });
  return pendapatanPerLini(c ?? (await muatKonteksLain(tx)), t, (x) => x.keputusan === "INPUT");
}

/** Untuk tampilan: penentuan lini beberapa transaksi sekaligus (konteks dimuat sekali). */
export async function penentuanTampil(daftar: TrxCompany[]): Promise<Map<string, Penentuan>> {
  const c = await muatKonteksLain(prisma);
  return new Map(daftar.map((t) => [t.id, tentukanCompany(c, t)]));
}

export { bulatkan };

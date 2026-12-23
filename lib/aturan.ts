// Pemilah LINI UTAMA: menentukan Input / Tidak Input dan akun untuk Pemasukan dan Pengeluaran.
// Fungsi di sini MURNI (tanpa database): konteks dimuat sekali lewat muatKonteks lalu dipakai berulang.
// Tidak ada nama lini atau kode akun di sini: lini utama dibaca dari tabel Company, akun dari Peta Peran Akun.
import type { Keputusan, PemilikProyek, PemilikRekening, PrismaClient, Prisma } from "@prisma/client";
import { berlakuDiLini, cariHutang, type JenisHutangKode, type KataHutang } from "@/lib/hutang";
import { akunBelumPasti, cariKataKunci, kategoriUmum, type InfoAkun, type KataKunci } from "@/lib/kata-kunci";
import { muatLini, pilihUtama, type Lini } from "@/lib/company";
import { muatPeran, type Peran, type PetaPeran } from "@/lib/peran";
import { jadiAturan, type Aturan } from "@/lib/alokasi";

type Tx = Prisma.TransactionClient | PrismaClient;

export const kunci = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

export type RekeningInfo = { pemilik: PemilikRekening; akunKode: string | null; satu: string | null };

export type Konteks = {
  utama: Lini;
  semuaLini: Lini[];
  P: PetaPeran;
  info: InfoAkun;
  rekening: Map<string, RekeningInfo>;
  alias: Map<string, string>; // alias (huruf kecil) -> nama baku
  proyek: Map<string, { id: string; nama: string; atasNama: PemilikProyek; tanggalSelesai: Date | null }>;
  kamusMasuk: Map<string, { akunKode: string | null; dicatat: boolean; aturanId: string | null; akunPer: Map<string, string> }>;
  kamusKeluar: Map<string, { akunKode: string | null; dicatat: boolean; kategoriAset: boolean; aturanId: string | null; akunPer: Map<string, string> }>;
  aturan: Map<string, Aturan>;
  kataKunci: KataKunci[]; // filter kedua sesudah kamus
  batasAset: number;
  kataHutang: KataHutang[]; // kata kunci pengenal hutang (Pengaturan > Kata Kunci)
  /** Konsep dompet: rekening bersama = dompet; pengeluaran lini utama dari dompet mengurangi kasnya, bukan menambah modal pemilik. */
  dompet: boolean;
};

/** Apakah akun sama dengan akun peran itu (peran yang belum ditunjuk tidak pernah cocok). */
export const peranCocok = (P: PetaPeran, akun: string | null | undefined, peran: Peran, companyId?: string) => !!akun && akun === P.cari(peran, companyId);

export async function muatKonteks(tx: Tx): Promise<Konteks> {
  const [rek, ali, pry, kam, kata, ket, hutang, akun, aturan, semuaLini, P] = await Promise.all([
    tx.rekening.findMany(), tx.aliasProyek.findMany(), tx.proyek.findMany(),
    tx.kamusKategori.findMany({ include: { akunPerCompany: true } }), tx.aturanPengecualian.findMany({ where: { aktif: true } }), tx.ketetapan.findMany(),
    tx.kataKunciHutang.findMany({ where: { aktif: true } }), tx.akun.findMany(), tx.aturanAlokasi.findMany({ include: { porsi: true } }),
    muatLini(tx), muatPeran(tx),
  ]);
  const utama = pilihUtama(semuaLini);
  if (!utama) throw new Error("Belum ada lini bisnis. Jalankan Panduan Pemasangan (/pasang) dulu.");
  const dompet = ket.find((x) => x.kunci === "konsep_dompet")?.nilai === "1";
  const per = (k: (typeof kam)[number]) => new Map(k.akunPerCompany.map((a) => [a.companyId, a.akunKode]));
  return {
    utama, semuaLini, P, dompet,
    info: new Map(akun.map((a) => [a.kode, { kelompok: a.kelompok, normalBalance: a.normalBalance }])),
    rekening: new Map(rek.map((r) => [kunci(r.nama), {
      pemilik: r.pemilik,
      akunKode: dompet && r.pemilik === "REKENING_LAIN" ? P("KAS", utama.id) : r.akunKode,
      satu: r.pemilik === "UTAMA" ? utama.id : r.mode === "SATU" && r.companyId ? r.companyId : null,
    }])),
    alias: new Map(ali.map((a) => [kunci(a.alias), a.namaBaku])),
    proyek: new Map(pry.map((p) => [kunci(p.nama), { id: p.id, nama: p.nama, atasNama: p.atasNama, tanggalSelesai: p.tanggalSelesai }])),
    kamusMasuk: new Map(kam.filter((k) => k.arah === "MASUK").map((k) => [kunci(k.nama), { akunKode: k.akunKode, dicatat: k.dicatat, aturanId: k.aturanId, akunPer: per(k) }])),
    kamusKeluar: new Map(kam.filter((k) => k.arah === "KELUAR").map((k) => [kunci(k.nama), { akunKode: k.akunKode, dicatat: k.dicatat, kategoriAset: k.kategoriAset && utama.fiturAset, aturanId: k.aturanId, akunPer: per(k) }])),
    aturan: new Map(aturan.map((a) => [a.id, jadiAturan(a)])),
    kataKunci: kata.filter((k) => berlakuDiLini(k.lini, utama.id)).map((k) => ({ kata: kunci(k.kataKunci), tindakan: k.tindakan, akunKode: k.akunKode, alasan: k.alasan })),
    batasAset: Number(ket.find((k) => k.kunci === "batas_aset")?.nilai ?? 500000),
    kataHutang: utama.fiturHutang ? hutang.filter((h) => berlakuDiLini(h.lini, utama.id)).map((h) => ({ kata: kunci(h.kataKunci), jenis: h.jenis })) : [],
  };
}

export type TransaksiMasuk = {
  tanggal: Date; uraian: string; kategori: string | null; rekening: string; projectMentah: string | null; nominal: number;
  // pilihan manual hasil review (opsional)
  keputusanManual?: Keputusan | null; akunPilihan?: string | null;
};

export type HasilAturan = {
  keputusan: Keputusan; saran: Keputusan; alasan: string;
  pemilikRekening: PemilikRekening | null;
  projectBaku: string | null; proyekId: string | null;
  akunDebit: string | null; akunKredit: string | null; nominalJurnal: number;
  asetBaru: boolean; // debit akun aset tetap: menjadi aset yang disusutkan
  hutang: { jenis: JenisHutangKode; kata: string } | null; // dicatat sebagai hutang menurut kata kunci
};

const kosong = (s: string | null | undefined) => !s || s.trim() === "";

function bakuProyek(k: Konteks, mentah: string | null) {
  if (!k.utama.fiturProyek || kosong(mentah)) return { baku: null as string | null, p: undefined };
  const t = mentah!.trim();
  const baku = k.alias.get(kunci(t)) ?? t;
  return { baku, p: k.proyek.get(kunci(baku)) };
}

/** Awal bulan dari sebuah tanggal (UTC). */
const awalBulan = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);

/** Transaksi dari rekening milik lini utama selalu dicatat (bila saklarnya menyala). */
const terkunciInput = (k: Konteks, rek: RekeningInfo | undefined) => rek?.pemilik === "UTAMA" && k.utama.selaluDicatat;

export function aturanPemasukan(k: Konteks, t: TransaksiMasuk): HasilAturan {
  const { P, utama } = k, N = utama.nama;
  const { baku, p } = bakuProyek(k, t.projectMentah);
  const rek = k.rekening.get(kunci(t.rekening));
  const lini = k.kamusMasuk.get(kunci(t.kategori));
  const uangMuka = utama.fiturProyek && peranCocok(P, lini?.akunKode, "UANG_MUKA");

  // Filter kedua: hanya bila kamus tidak memberi aturan pasti (kategori belum ada / penampung), dan tanpa proyek.
  const kena = kosong(t.projectMentah) && (!lini || kategoriUmum(t.kategori)) ? cariKataKunci(k.kataKunci, "MASUK", t.uraian, k.info) : null;
  const akunKunci = kena?.tindakan === "AKUN" ? kena.akunKode : null;

  let saran: Keputusan; let alasan: string;
  if (!rek) { saran = "REVIEW"; alasan = `Rekening belum ada di Pengaturan: ${t.rekening}`; }
  else if (terkunciInput(k, rek)) { saran = "INPUT"; alasan = `Masuk ke rekening ${N}`; }
  else if (kena) { saran = akunKunci ? "INPUT" : "TIDAK_INPUT"; alasan = `Kata kunci "${kena.kata}": ${kena.alasan}`; }
  else if (!lini) { saran = "REVIEW"; alasan = `Lini bisnis belum ada di Kamus: ${t.kategori ?? "(kosong)"}`; }
  // Cukup dari Kamus (Dicatat, Akun) dan kolom Project: tidak dicatat -> tidak; ada proyek -> ikut pemilik proyek.
  else if (!lini.dicatat) { saran = "TIDAK_INPUT"; alasan = `Kategori ${t.kategori} tidak dicatat di ${N}`; }
  else if (baku) {
    if (!p) { saran = "REVIEW"; alasan = `Proyek belum ada di Daftar Proyek: ${baku}`; }
    else if (p.atasNama === "UTAMA") { saran = "INPUT"; alasan = `Proyek ${p.nama} milik ${N}`; }
    else { saran = "TIDAK_INPUT"; alasan = `Proyek ${p.nama} milik perorangan`; }
  }
  else if (uangMuka) { saran = "REVIEW"; alasan = "Pemasukan proyek tanpa nama proyek"; }
  else { saran = "INPUT"; alasan = `Kategori ${t.kategori} dicatat menurut kamus`; }

  // Rekening lini utama selalu INPUT (terkunci); selain itu pilihan manual menimpa saran.
  let keputusan = saran;
  if (terkunciInput(k, rek)) keputusan = "INPUT";
  else if (t.keputusanManual) { keputusan = t.keputusanManual; alasan = `Pilihan manual (${t.keputusanManual}); saran mesin: ${alasan}`; }

  // Hutang: uraian memuat kata kunci pinjaman -> sisi kredit ke utang pinjaman (kecuali akun lain dipilih manual).
  const hutang = keputusan === "INPUT" && !t.akunPilihan ? cariHutang(k.kataHutang, "MASUK", t.uraian) : null;
  let akunKredit: string | null = null;
  if (keputusan === "INPUT") {
    if (t.akunPilihan) akunKredit = t.akunPilihan;
    else if (hutang) akunKredit = P("UTANG_PINJAMAN", utama.id);
    else if (akunKunci) akunKredit = akunKunci;
    else if (uangMuka) {
      const sudahDiakui = p?.tanggalSelesai && p.tanggalSelesai.getTime() < awalBulan(t.tanggal);
      akunKredit = sudahDiakui ? P("PIUTANG", utama.id) : P("UANG_MUKA", utama.id); // pelunasan proyek yang sudah diakui = piutang, selain itu uang muka
    } else akunKredit = lini?.akunKode ?? P("TUNGGU_MASUK", utama.id);
  }
  const ok = keputusan === "INPUT" && !!akunKredit && !!rek;
  const akunDebit = ok ? P("KAS", utama.id) : null;
  const hutangOk = ok && hutang ? hutang : null;
  if (ok && akunKunci && !hutangOk && !t.akunPilihan && !alasan.startsWith("Kata kunci")) alasan = `${alasan}; akun dari kata kunci "${kena!.kata}"`;
  if (hutangOk) alasan = `${alasan}; dicatat sebagai hutang (kata kunci "${hutangOk.kata}")`;
  return {
    keputusan, saran, alasan, pemilikRekening: rek?.pemilik ?? null, projectBaku: baku, proyekId: p?.id ?? null,
    akunDebit, akunKredit: ok ? akunKredit : null, nominalJurnal: ok ? t.nominal : 0, asetBaru: false, hutang: hutangOk,
  };
}

export function aturanPengeluaran(k: Konteks, t: TransaksiMasuk): HasilAturan {
  const { P, utama } = k, N = utama.nama;
  const { baku, p } = bakuProyek(k, t.projectMentah);
  const rek = k.rekening.get(kunci(t.rekening));
  const kat = k.kamusKeluar.get(kunci(t.kategori));
  const berProyek = utama.fiturProyek && !kosong(t.projectMentah);

  let saran: Keputusan; let alasan: string;
  // Filter kedua: hanya bila kamus tidak memberi aturan pasti, dan kolom Project kosong.
  // Aturan pasti = akun nyata, kategori aset, pajak, atau "tidak dicatat".
  // Kategori gabungan (namanya memuat PPN dan PPh): dua hakikat akuntansi, dipisah dari uraian. Kategori terpisah tidak butuh ini.
  const pajakCampuran = !!kat && /ppn/i.test(t.kategori ?? "") && /pph/i.test(t.kategori ?? "");
  const belumPasti = !kat || kategoriUmum(t.kategori) || (kat.dicatat && !kat.kategoriAset && !pajakCampuran && akunBelumPasti(kat.akunKode, P, utama.id));
  const kena = !berProyek && belumPasti ? cariKataKunci(k.kataKunci, "KELUAR", t.uraian, k.info) : null;
  const akunKunci = kena?.tindakan === "AKUN" ? kena.akunKode : null;
  if (!rek) { saran = "REVIEW"; alasan = `Rekening belum ada di Pengaturan: ${t.rekening}`; }
  else if (terkunciInput(k, rek)) { saran = "INPUT"; alasan = `Dibayar dari rekening ${N}`; }
  else if (kena) { saran = akunKunci ? "INPUT" : "TIDAK_INPUT"; alasan = `Kata kunci "${kena.kata}": ${kena.alasan}`; }
  else if (kat?.kategoriAset && berProyek) { saran = "INPUT"; alasan = "Kategori aset dengan proyek"; }
  else if (kat?.kategoriAset) { saran = "TIDAK_INPUT"; alasan = "Kategori aset tanpa proyek: aset perorangan"; }
  else if (!kat) { saran = "REVIEW"; alasan = `Kategori belum ada di Kamus: ${t.kategori ?? "(kosong)"}`; }
  else if (berProyek) {
    if (!p) { saran = "REVIEW"; alasan = `Proyek belum ada di Daftar Proyek: ${baku}`; }
    else if (p.atasNama === "UTAMA") { saran = "INPUT"; alasan = `Biaya proyek ${p.nama} milik ${N}`; }
    else { saran = "TIDAK_INPUT"; alasan = `Proyek ${p.nama} milik perorangan`; }
  } else if (!kat.dicatat) { saran = "TIDAK_INPUT"; alasan = `Kategori ${t.kategori} tidak dicatat di ${N}`; }
  else { saran = "INPUT"; alasan = `Kategori ${t.kategori} dicatat di ${N}`; }

  let keputusan = saran;
  if (terkunciInput(k, rek)) keputusan = "INPUT";
  else if (t.keputusanManual) { keputusan = t.keputusanManual; alasan = `Pilihan manual (${t.keputusanManual}); saran mesin: ${alasan}`; }

  // Hutang: uraian memuat kata kunci pembayaran hutang (tanpa proyek) -> sisi debit ke utang pinjaman (kecuali akun lain dipilih manual).
  const hutang = keputusan === "INPUT" && !t.akunPilihan && !berProyek ? cariHutang(k.kataHutang, "KELUAR", t.uraian) : null;
  let akunDebit: string | null = null;
  let asetBaru = false;
  if (keputusan === "INPUT") {
    if (t.akunPilihan) akunDebit = t.akunPilihan;
    else if (hutang) akunDebit = P("UTANG_PINJAMAN", utama.id);
    else if (akunKunci) { akunDebit = akunKunci; asetBaru = utama.fiturAset && peranCocok(P, akunKunci, "ASET_TETAP", utama.id); }
    else if (kat?.kategoriAset) { asetBaru = t.nominal >= k.batasAset; akunDebit = asetBaru ? P("ASET_TETAP", utama.id) : P("PERLENGKAPAN", utama.id); }
    else if (berProyek) akunDebit = P("PDP", utama.id);
    else if (pajakCampuran) akunDebit = kunci(t.uraian).includes("ppn") ? P("UTANG_PPN", utama.id) : P("BEBAN_PAJAK", utama.id);
    else akunDebit = kat?.akunKode ?? P("TUNGGU_KELUAR", utama.id);
  }
  const ok = keputusan === "INPUT" && !!akunDebit && !!rek?.akunKode;
  if (ok && akunKunci && !hutang && !t.akunPilihan && !alasan.startsWith("Kata kunci")) alasan = `${alasan}; akun dari kata kunci "${kena!.kata}"`;
  if (ok && hutang) alasan = `${alasan}; dicatat sebagai pembayaran hutang (kata kunci "${hutang.kata}")`;
  return {
    keputusan, saran, alasan, pemilikRekening: rek?.pemilik ?? null, projectBaku: baku, proyekId: p?.id ?? null,
    akunDebit: ok ? akunDebit : null, akunKredit: ok ? rek!.akunKode : null, nominalJurnal: ok ? t.nominal : 0,
    asetBaru: ok && asetBaru && !hutang,
    hutang: ok && hutang ? hutang : null,
  };
}

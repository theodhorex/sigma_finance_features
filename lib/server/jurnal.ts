// SERVICE POSTING JURNAL NERACA - satu-satunya tempat jurnal dibentuk.
// Konvensi (docs/konvensi-jurnal.md): ASET D-K; LIABILITAS & EKUITAS K-D; setiap grupId seimbang (Dr = Cr).
//
// Akun penyeimbang (keputusan desain, lihat laporan):
//  - Transaksi operasional (pemasukan/pengeluaran tanpa efek sekunder rule) :
//      Dr Kas / Cr "Laba (Rugi) Berjalan diadjust"   (pemasukan)
//      Dr "Laba (Rugi) Berjalan diadjust" / Cr Kas   (pengeluaran)
//  - Perolehan aset (saldo awal)  : Dr Aset Tetap / Cr Modal Pemilik
//  - Liabilitas (sisa hutang)     : Dr Modal Pemilik / Cr Hutang <kategori>
//  - Penyusutan bulanan (B1)      : Dr Modal Pemilik / Cr Akumulasi Penyusutan Aset Tetap
//  - Pindah akun                  : Dr Kas Berjalan / Cr Kas Berjalan (netral; selisih kurs -> Laba Berjalan)
import { randomUUID } from "node:crypto";
import { posisiSekunder } from "./categorize";
import type { AkunRef, JenisEfek, Posisi, RuleLengkap, SumberJurnal } from "./types";

export const AKUN = {
  KAS: "Kas Berjalan",
  ASET_TETAP: "Aset Tetap",
  AKUMULASI: "Akumulasi Penyusutan Aset Tetap",
  MODAL: "Modal Pemilik",
  LABA_DITAHAN: "Laba Ditahan",
  LABA_BERJALAN: "Laba (Rugi) Berjalan diadjust",
} as const;

export interface JurnalLine {
  akun: string; // KategoriTujuan.nama
  nominal: number; // > 0
  posisi: Posisi;
  jenisEfek: JenisEfek;
  deskripsi?: string | null;
  categorizationRuleId?: string | null;
}

export interface SumberRef {
  pemasukanId?: string;
  pengeluaranId?: string;
  pindahAkunId?: string;
  liabilitasId?: string;
  asetId?: string;
  penyusutanId?: string;
}

export interface JurnalGroup {
  grupId: string;
  tanggal: Date;
  sumber: SumberJurnal;
  source: SumberRef;
  lines: JurnalLine[];
}

export class JurnalError extends Error {}

const round2 = (n: number) => Math.round(n * 100) / 100;
const opposite = (p: Posisi): Posisi => (p === "DEBIT" ? "KREDIT" : "DEBIT");

export function totalDebitKredit(lines: Pick<JurnalLine, "nominal" | "posisi">[]): { debit: number; kredit: number } {
  let debit = 0;
  let kredit = 0;
  for (const l of lines) {
    if (l.posisi === "DEBIT") debit += l.nominal;
    else kredit += l.nominal;
  }
  return { debit: round2(debit), kredit: round2(kredit) };
}

export function isSeimbang(lines: Pick<JurnalLine, "nominal" | "posisi">[]): boolean {
  const { debit, kredit } = totalDebitKredit(lines);
  return lines.length > 0 && Math.abs(debit - kredit) < 0.005;
}

export function assertSeimbang(g: JurnalGroup): void {
  if (!isSeimbang(g.lines)) {
    const { debit, kredit } = totalDebitKredit(g.lines);
    throw new JurnalError(`Jurnal tidak seimbang (grup ${g.grupId}): Dr ${debit} != Cr ${kredit}`);
  }
}

function group(tanggal: Date, sumber: SumberJurnal, source: SumberRef, lines: JurnalLine[]): JurnalGroup {
  const g: JurnalGroup = { grupId: randomUUID(), tanggal, sumber, source, lines: lines.map((l) => ({ ...l, nominal: round2(l.nominal) })) };
  assertSeimbang(g);
  return g;
}

function cekNominal(n: number, label: string) {
  if (!Number.isFinite(n) || n <= 0) throw new JurnalError(`${label}: nominal harus > 0 (diterima ${n})`);
}

/**
 * Pemasukan -> UTAMA Debit; Pengeluaran -> UTAMA Kredit (akun utama = rule.tujuan atau Kas Berjalan).
 * - Rule ber-efek (MENAMBAH/MENGURANGI) -> baris SEKUNDER ke akun terdampak.
 * - Selain itu (tanpa rule / TIDAK_BERPENGARUH) -> transaksi operasional, penyeimbang = Laba (Rugi) Berjalan.
 * Bila rule ber-efek menghasilkan jurnal tak seimbang (mis. Dr Kas + Dr Aset), JurnalError dilempar.
 */
export function jurnalTransaksiKas(p: {
  tipe: "PEMASUKAN" | "PENGELUARAN";
  id: string;
  tanggal: Date;
  nominal: number; // IDR
  deskripsi: string;
  rule: RuleLengkap | null;
}): JurnalGroup {
  cekNominal(p.nominal, p.tipe);
  const utama: Posisi = p.tipe === "PEMASUKAN" ? "DEBIT" : "KREDIT";
  const akunUtama = p.rule?.tujuan.nama ?? AKUN.KAS;
  const ruleId = p.rule?.id ?? null;
  const lines: JurnalLine[] = [
    { akun: akunUtama, nominal: p.nominal, posisi: utama, jenisEfek: "UTAMA", deskripsi: p.deskripsi, categorizationRuleId: ruleId },
  ];
  if (p.rule && p.rule.logika !== "TIDAK_BERPENGARUH" && p.rule.terdampak) {
    lines.push({
      akun: p.rule.terdampak.nama,
      nominal: p.nominal,
      posisi: posisiSekunder(p.rule.terdampak.saldoNormal, p.rule.logika),
      jenisEfek: "SEKUNDER",
      deskripsi: p.deskripsi,
      categorizationRuleId: ruleId,
    });
  } else {
    lines.push({ akun: AKUN.LABA_BERJALAN, nominal: p.nominal, posisi: opposite(utama), jenisEfek: "SEKUNDER", deskripsi: p.deskripsi, categorizationRuleId: ruleId });
  }
  return group(p.tanggal, p.tipe, p.tipe === "PEMASUKAN" ? { pemasukanId: p.id } : { pengeluaranId: p.id }, lines);
}

/** Pindah akun: kas masuk di akun tujuan, kas keluar dari akun asal. Selisih nominal (kurs) masuk Laba Berjalan. */
export function jurnalTransfer(p: {
  id: string; tanggal: Date; dariAkun: string; keAkun: string; nominalKeluar: number; nominalMasuk: number;
}): JurnalGroup {
  cekNominal(p.nominalKeluar, "Pindah akun (keluar)");
  cekNominal(p.nominalMasuk, "Pindah akun (masuk)");
  const d = `Pindah akun ${p.dariAkun} -> ${p.keAkun}`;
  const lines: JurnalLine[] = [
    { akun: AKUN.KAS, nominal: p.nominalMasuk, posisi: "DEBIT", jenisEfek: "UTAMA", deskripsi: d },
    { akun: AKUN.KAS, nominal: p.nominalKeluar, posisi: "KREDIT", jenisEfek: "UTAMA", deskripsi: d },
  ];
  const selisih = round2(p.nominalMasuk - p.nominalKeluar);
  if (Math.abs(selisih) >= 0.01) {
    lines.push({ akun: AKUN.LABA_BERJALAN, nominal: Math.abs(selisih), posisi: selisih > 0 ? "KREDIT" : "DEBIT", jenisEfek: "SEKUNDER", deskripsi: `${d} (selisih kurs)` });
  }
  return group(p.tanggal, "TRANSFER", { pindahAkunId: p.id }, lines);
}

/** Saldo hutang berjalan: Cr Hutang <kategori> / Dr Modal Pemilik. */
export function jurnalLiabilitas(p: { id: string; tanggal: Date; kategori: string; sisa: number; nama: string }): JurnalGroup {
  cekNominal(p.sisa, "Liabilitas (sisa)");
  const d = `Saldo hutang: ${p.nama}`;
  return group(p.tanggal, "LIABILITAS", { liabilitasId: p.id }, [
    { akun: p.kategori, nominal: p.sisa, posisi: "KREDIT", jenisEfek: "UTAMA", deskripsi: d },
    { akun: AKUN.MODAL, nominal: p.sisa, posisi: "DEBIT", jenisEfek: "SEKUNDER", deskripsi: d },
  ]);
}

/** Perolehan aset (saldo awal): Dr Aset Tetap / Cr Modal Pemilik. */
export function jurnalPerolehanAset(p: { id: string; tanggal: Date; hargaBeli: number; nama: string }): JurnalGroup {
  cekNominal(p.hargaBeli, "Aset (harga beli)");
  const d = `Perolehan aset: ${p.nama}`;
  return group(p.tanggal, "SALDO_AWAL", { asetId: p.id }, [
    { akun: AKUN.ASET_TETAP, nominal: p.hargaBeli, posisi: "DEBIT", jenisEfek: "UTAMA", deskripsi: d },
    { akun: AKUN.MODAL, nominal: p.hargaBeli, posisi: "KREDIT", jenisEfek: "SEKUNDER", deskripsi: d },
  ]);
}

/** Penyusutan bulanan: Dr Modal Pemilik / Cr Akumulasi Penyusutan. Tanggal = akhir bulan. */
export function jurnalPenyusutan(p: { id: string; tanggal: Date; nominal: number; nama: string }): JurnalGroup {
  cekNominal(p.nominal, "Penyusutan");
  const d = `Penyusutan ${p.nama}`;
  return group(p.tanggal, "PENYUSUTAN", { penyusutanId: p.id }, [
    { akun: AKUN.AKUMULASI, nominal: p.nominal, posisi: "KREDIT", jenisEfek: "UTAMA", deskripsi: d },
    { akun: AKUN.MODAL, nominal: p.nominal, posisi: "DEBIT", jenisEfek: "SEKUNDER", deskripsi: d },
  ]);
}

// ─── Persistensi ─────────────────────────────────────────

/** Minimal yang dibutuhkan dari Prisma client / transaction client (mudah di-mock di tes). */
export interface JurnalRow {
  id: string;
  grupId: string;
  tanggal: Date;
  kategoriTujuanId: string;
  nominal: number;
  posisi: Posisi;
  jenisEfek: JenisEfek;
  sumber: SumberJurnal;
  deskripsi: string | null;
  categorizationRuleId: string | null;
  pemasukanId: string | null;
  pengeluaranId: string | null;
  pindahAkunId: string | null;
  liabilitasId: string | null;
  asetId: string | null;
  penyusutanId: string | null;
}

export interface JurnalDb {
  jurnalNeraca: { createMany(args: { data: JurnalRow[] }): Promise<unknown> };
}

export function jurnalToRows(groups: JurnalGroup[], akunByNama: Map<string, AkunRef>): JurnalRow[] {
  const rows: JurnalRow[] = [];
  for (const g of groups) {
    assertSeimbang(g);
    for (const l of g.lines) {
      const akun = akunByNama.get(l.akun);
      if (!akun) throw new JurnalError(`Kategori tujuan "${l.akun}" tidak ditemukan.`);
      rows.push({
        id: randomUUID(),
        grupId: g.grupId,
        tanggal: g.tanggal,
        kategoriTujuanId: akun.id,
        nominal: l.nominal,
        posisi: l.posisi,
        jenisEfek: l.jenisEfek,
        sumber: g.sumber,
        deskripsi: l.deskripsi ?? null,
        categorizationRuleId: l.categorizationRuleId ?? null,
        pemasukanId: g.source.pemasukanId ?? null,
        pengeluaranId: g.source.pengeluaranId ?? null,
        pindahAkunId: g.source.pindahAkunId ?? null,
        liabilitasId: g.source.liabilitasId ?? null,
        asetId: g.source.asetId ?? null,
        penyusutanId: g.source.penyusutanId ?? null,
      });
    }
  }
  return rows;
}

/** Simpan semua grup (divalidasi seimbang) dengan createMany per 500 baris. Panggil di dalam transaksi. */
export async function postJurnal(db: JurnalDb, groups: JurnalGroup[], akunByNama: Map<string, AkunRef>, chunk = 500): Promise<number> {
  const rows = jurnalToRows(groups, akunByNama);
  for (let i = 0; i < rows.length; i += chunk) {
    await db.jurnalNeraca.createMany({ data: rows.slice(i, i + chunk) });
  }
  return rows.length;
}

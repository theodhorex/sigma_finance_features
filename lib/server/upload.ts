// Upload & parsing CSV/XLSX per tipe: pratinjau (tanpa tulis) -> simpan (satu transaksi per upload).
// Dipakai POST /api/upload. Logika murni ada di siapkanUpload(); I/O database lewat konteks/PrismaClient yang disuntik.
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { kategorikan } from "./categorize";
import { endOfMonth, isoDate } from "./dates";
import { asetLainYangDimaksud, cariAset, cariMirip, hargaBeda, rencanaPembaruan, type AsetAda, type PembaruanAset } from "./aset-acuan";
import { jadwalPenyusutan } from "./depresiasi";
import { postPenyusutanSampaiBulanIni } from "./penyusutan-otomatis";
import { assignFingerprints, kunciAcuanLiabilitas } from "./fingerprint";
import {
  AKUN, jurnalLiabilitas, jurnalPenyusutan, jurnalPerolehanAset, jurnalTransaksiKas, jurnalTransfer, JurnalError, postJurnal, type JurnalGroup,
} from "./jurnal";
import { toIdr } from "./kurs";
import {
  parseAset, parseLiabilitas, parsePemasukan, parsePengeluaran, parsePindahAkun, type BarisGalat,
} from "./parsers";
import type { AkunRef, RuleLengkap, TipeUpload } from "./types";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const FALLBACK_KATEGORI = "Lain-lain / Belum Terkategori";
export const TIPE_UPLOAD: readonly TipeUpload[] = ["PEMASUKAN", "PENGELUARAN", "ASET", "PINDAH_AKUN", "LIABILITAS"];

export interface KonteksUpload {
  rules: RuleLengkap[]; // rule aktif semua tipe
  akunByNama: Map<string, AkunRef>;
  usdRate: number;
  sekarang: Date;
  /** Fingerprint (dari daftar) yang sudah ada di database untuk tipe ini. */
  fingerprintAda: (type: TipeUpload, fps: string[]) => Promise<Set<string>>;
  /** Kode aset (dari daftar) yang sudah dipakai di database. */
  kodeAsetAda: (kode: string[]) => Promise<Set<string>>;
  /** Aset yang sudah ada (kode ada di daftar, atau nama sama, atau hasil pengeluaran); kosong bila tidak disuntik. */
  asetAda?: (q: { kode: string[]; nama: string[] }) => Promise<AsetAda[]>;
  /** Liabilitas yang sudah ada di database menurut kunciAcuan (kosong bila tidak disuntik). */
  liabilitasAda?: (kunci: string[]) => Promise<Map<string, LiabilitasAda>>;
}

export interface LiabilitasAda {
  id: string;
  nominal: number;
  terbayar: number;
  jatuhTempo: Date | null;
  bungaPersen: number | null;
  catatan: string | null;
}

/** Pembaruan data bukan uang untuk baris Liabilitas yang sudah ada. */
export interface PembaruanLiabilitas {
  id: string;
  data: { jatuhTempo?: Date | null; bungaPersen?: number | null; catatan?: string | null };
}

export interface PeringatanUpload { baris: number; pesan: string }
const MAX_PERINGATAN = 100;
const rp = (n: number) => `Rp ${n.toLocaleString("id-ID", { maximumFractionDigits: 2 })}`;

export interface BarisSiap {
  excelRow: number;
  id: string;
  data: Record<string, unknown>; // siap untuk createMany (tanpa uploadBatchId)
  groups: JurnalGroup[];
  penyusutan: { id: string; asetId: string; tahun: number; bulan: number; nominal: number }[];
  aset?: Record<string, unknown>;
}

export interface HasilSiap {
  type: TipeUpload;
  totalRows: number;
  rows: BarisSiap[];
  errors: BarisGalat[];
  duplikat: BarisGalat[];
  dikategorikan: number; // baris yang kategori/lini bisnisnya diisi otomatis dari rule
  asetDidaftarkan: number;
  diperbarui: number; // baris Liabilitas/Aset sudah ada, data bukan uangnya berubah
  tanpaPerubahan: number; // baris Liabilitas/Aset sudah ada, tidak ada perubahan
  peringatan: PeringatanUpload[];
  pembaruanLiabilitas: PembaruanLiabilitas[];
  pembaruanAset: PembaruanAset[];
}

const lewat = (e: unknown, errors: BarisGalat[], baris: number) => {
  if (e instanceof JurnalError) errors.push({ baris, pesan: e.message });
  else throw e;
};

export async function siapkanUpload(type: TipeUpload, buffer: Buffer, ctx: KonteksUpload): Promise<HasilSiap> {
  const out: HasilSiap = { type, totalRows: 0, rows: [], errors: [], duplikat: [], dikategorikan: 0, asetDidaftarkan: 0, diperbarui: 0, tanpaPerubahan: 0, peringatan: [], pembaruanLiabilitas: [], pembaruanAset: [] };
  const rulesTipe = ctx.rules.filter((r) => r.type === type);

  if (type === "PEMASUKAN") {
    const p = parsePemasukan(buffer);
    out.errors.push(...p.errors);
    out.totalRows = p.rows.length + p.errors.length;
    const fps = assignFingerprints(p.rows, ({ data: d }) => ({ tanggal: d.tanggal, nominal: d.total, keterangan: d.keterangan, akun: d.akunTujuan }));
    const ada = await ctx.fingerprintAda(type, fps);
    p.rows.forEach(({ excelRow, data: d }, i) => {
      if (ada.has(fps[i])) { out.duplikat.push({ baris: excelRow, pesan: "Sudah pernah diunggah (fingerprint sama)." }); return; }
      const k = kategorikan(d.liniBisnis, d.keterangan, rulesTipe, type);
      if (k.diterapkan) out.dikategorikan++;
      const id = randomUUID();
      try {
        const groups = d.diterima > 0
          ? [jurnalTransaksiKas({ tipe: "PEMASUKAN", id, tanggal: d.tanggal, nominal: toIdr(d.diterima, d.mataUang, ctx.usdRate), deskripsi: d.keterangan.slice(0, 191), rule: k.rule })]
          : [];
        out.rows.push({ excelRow, id, groups, penyusutan: [], data: { ...d, liniBisnis: k.nilai || FALLBACK_KATEGORI, fingerprint: fps[i], keterangan: d.keterangan, id } });
      } catch (e) { lewat(e, out.errors, excelRow); }
    });
  } else if (type === "PENGELUARAN") {
    const p = parsePengeluaran(buffer);
    out.errors.push(...p.errors);
    out.totalRows = p.rows.length + p.errors.length;
    const fps = assignFingerprints(p.rows, ({ data: d }) => ({ tanggal: d.tanggal, nominal: d.nominal, keterangan: d.nama, akun: d.sumberAkun }));
    const ada = await ctx.fingerprintAda(type, fps);
    p.rows.forEach(({ excelRow, data: d }, i) => {
      if (ada.has(fps[i])) { out.duplikat.push({ baris: excelRow, pesan: "Sudah pernah diunggah (fingerprint sama)." }); return; }
      const k = kategorikan(d.kategori, d.nama, rulesTipe, type);
      if (k.diterapkan) out.dikategorikan++;
      const id = randomUUID();
      try {
        const groups = [jurnalTransaksiKas({ tipe: "PENGELUARAN", id, tanggal: d.tanggal, nominal: toIdr(d.nominal, d.mataUang, ctx.usdRate), deskripsi: d.nama.slice(0, 191), rule: k.rule })];
        let aset: Record<string, unknown> | undefined;
        if (k.rule?.terdampak?.nama === AKUN.ASET_TETAP && k.rule.logika === "MENAMBAH_KATEGORI_LAIN") {
          out.asetDidaftarkan++;
          const ref = d.noReferensi ? d.noReferensi : id;
          aset = {
            id: randomUUID(),
            namaAset: d.nama,
            hargaBeli: toIdr(d.nominal, d.mataUang, ctx.usdRate),
            tahunPembelian: d.tanggal,
            umurEkonomisThn: null,
            nilaiResidu: null,
            kode: null,
            keterangan: `Dibeli lewat pengeluaran ${ref}`,
            pengeluaranId: id,
          };
        }
        out.rows.push({ excelRow, id, groups, penyusutan: [], aset, data: { ...d, kategori: k.nilai || FALLBACK_KATEGORI, fingerprint: fps[i], id } });
      } catch (e) { lewat(e, out.errors, excelRow); }
    });
  } else if (type === "PINDAH_AKUN") {
    const p = parsePindahAkun(buffer);
    out.errors.push(...p.errors);
    out.totalRows = p.rows.length + p.errors.length;
    const fps = assignFingerprints(p.rows, ({ data: d }) => ({ tanggal: d.tanggal, nominal: d.nominal, keterangan: d.catatan, akun: `${d.dariAkun}>${d.keAkun}` }));
    const ada = await ctx.fingerprintAda(type, fps);
    p.rows.forEach(({ excelRow, data: d }, i) => {
      if (ada.has(fps[i])) { out.duplikat.push({ baris: excelRow, pesan: "Sudah pernah diunggah (fingerprint sama)." }); return; }
      const id = randomUUID();
      try {
        const keluar = toIdr(d.nominal, d.mataUangAsal, ctx.usdRate);
        const masuk = d.nominalTujuan !== null ? toIdr(d.nominalTujuan, d.mataUangTujuan, ctx.usdRate)
          : d.mataUangAsal === d.mataUangTujuan ? keluar : toIdr(d.nominal, d.mataUangTujuan, ctx.usdRate);
        out.rows.push({ excelRow, id, penyusutan: [], groups: [jurnalTransfer({ id, tanggal: d.tanggal, dariAkun: d.dariAkun, keAkun: d.keAkun, nominalKeluar: keluar, nominalMasuk: masuk })], data: { ...d, fingerprint: fps[i], id } });
      } catch (e) { lewat(e, out.errors, excelRow); }
    });
  } else if (type === "LIABILITAS") {
    const p = parseLiabilitas(buffer);
    out.errors.push(...p.errors);
    out.totalRows = p.rows.length + p.errors.length;
    const kunci = p.rows.map(({ data: d }) => kunciAcuanLiabilitas(d));
    const ada = (await ctx.liabilitasAda?.(kunci)) ?? new Map<string, LiabilitasAda>();
    const kunciFile = new Set<string>();
    p.rows.forEach(({ excelRow, data: d }, i) => {
      const akun = ctx.akunByNama.get(d.kategori);
      if (!akun || akun.kategoriNeraca !== "LIABILITAS") {
        out.errors.push({ baris: excelRow, pesan: `Kategori "${d.kategori}" bukan KategoriTujuan LIABILITAS yang aktif.` });
        return;
      }
      if (kunciFile.has(kunci[i])) { out.errors.push({ baris: excelRow, pesan: "Baris ganda di file" }); return; }
      kunciFile.add(kunci[i]);
      const lama = ada.get(kunci[i]);
      if (lama) {
        // File Liabilitas hanya acuan: uang tidak diubah, tidak ada jurnal baru.
        const peringatan = (pesan: string) => { if (out.peringatan.length < MAX_PERINGATAN) out.peringatan.push({ baris: excelRow, pesan: `${d.nama}: ${pesan}` }); };
        const akhir = "(tidak diubah; catat pembayaran lewat halaman Liabilitas atau file Pengeluaran)";
        if (d.nominal.toFixed(2) !== lama.nominal.toFixed(2)) peringatan(`Nominal di file ${rp(d.nominal)}, di sistem ${rp(lama.nominal)} ${akhir}`);
        if (d.terbayar.toFixed(2) !== lama.terbayar.toFixed(2)) peringatan(`Terbayar di file ${rp(d.terbayar)}, di sistem ${rp(lama.terbayar)} ${akhir}`);
        const data: PembaruanLiabilitas["data"] = {};
        const tgl = (t: Date | null) => (t ? isoDate(t) : null);
        if (tgl(d.jatuhTempo) !== tgl(lama.jatuhTempo)) data.jatuhTempo = d.jatuhTempo;
        if ((d.bungaPersen ?? null) !== (lama.bungaPersen ?? null)) data.bungaPersen = d.bungaPersen;
        if ((d.catatan ?? null) !== (lama.catatan ?? null)) data.catatan = d.catatan;
        if (Object.keys(data).length > 0) { out.diperbarui++; out.pembaruanLiabilitas.push({ id: lama.id, data }); } else out.tanpaPerubahan++;
        return;
      }
      const id = randomUUID();
      const sisa = toIdr(d.nominal - d.terbayar, d.mataUang, ctx.usdRate);
      try {
        out.rows.push({ excelRow, id, penyusutan: [], groups: sisa > 0 ? [jurnalLiabilitas({ id, tanggal: d.tanggal, kategori: d.kategori, sisa, nama: d.nama })] : [], data: { ...d, id, kunciAcuan: kunci[i] } });
      } catch (e) { lewat(e, out.errors, excelRow); }
    });
  } else {
    const p = parseAset(buffer);
    out.errors.push(...p.errors);
    out.totalRows = p.rows.length + p.errors.length;
    const kodeFile = new Set<string>();
    const kodes = p.rows.map((r) => r.data.kode).filter((k): k is string => k !== null);
    const kodeDb = await ctx.kodeAsetAda(kodes);
    const ada = (await ctx.asetAda?.({ kode: kodes, nama: p.rows.map((r) => r.data.namaAset) })) ?? [];
    const cocok = p.rows.map(({ data: d }) => cariAset(d, ada));
    const terpakai = new Set(cocok.flatMap((a) => (a ? [a.id] : [])));
    const sudah = new Set<string>();
    const peringatan = (baris: number, pesan: string) => { if (out.peringatan.length < MAX_PERINGATAN) out.peringatan.push({ baris, pesan }); };
    p.rows.forEach(({ excelRow, data: d }, i) => {
      const lama = cocok[i];
      if (lama) {
        // File Aset hanya acuan: uang tidak diubah, tidak ada jurnal baru.
        if (sudah.has(lama.id)) { out.errors.push({ baris: excelRow, pesan: `Baris ini cocok dengan aset "${lama.namaAset}" yang sudah dicocokkan baris lain di file.` }); return; }
        if (d.kode !== null && d.kode !== lama.kode && (kodeDb.has(d.kode) || kodeFile.has(d.kode))) {
          out.errors.push({ baris: excelRow, pesan: `Kode aset "${d.kode}" sudah dipakai aset lain (kode harus unik).` }); return;
        }
        const lain = asetLainYangDimaksud(d, lama, ada);
        if (lain) { out.errors.push({ baris: excelRow, pesan: `Kode aset "${d.kode}" sudah dipakai aset "${lama.namaAset}", sedangkan nama dan tanggal cocok dengan aset "${lain.namaAset}" (kode harus unik).` }); return; }
        sudah.add(lama.id);
        if (d.kode !== null) kodeFile.add(d.kode);
        if (hargaBeda(d, lama)) peringatan(excelRow, `${d.namaAset}: Harga beli di file ${rp(d.hargaBeli)}, di sistem ${rp(lama.hargaBeli)} (tidak diubah)`);
        const { data, changes } = rencanaPembaruan(d, lama);
        if (Object.keys(data).length > 0) { out.diperbarui++; out.pembaruanAset.push({ id: lama.id, data, changes }); } else out.tanpaPerubahan++;
        return;
      }
      if (d.kode !== null) {
        if (kodeDb.has(d.kode) || kodeFile.has(d.kode)) { out.errors.push({ baris: excelRow, pesan: `Kode aset "${d.kode}" sudah dipakai (kode harus unik).` }); return; }
        kodeFile.add(d.kode);
      }
      const mirip = cariMirip(d, ada, terpakai);
      if (mirip) peringatan(excelRow, `${d.namaAset}: Mirip dengan aset ${mirip.namaAset} yang sudah ada; periksa agar tidak ganda`);
      const id = randomUUID();
      const tanggal = d.tahunPembelian ?? new Date(Date.UTC(ctx.sekarang.getUTCFullYear(), ctx.sekarang.getUTCMonth(), ctx.sekarang.getUTCDate()));
      try {
        const groups: JurnalGroup[] = [jurnalPerolehanAset({ id, tanggal, hargaBeli: d.hargaBeli, nama: d.namaAset })];
        const jadwal = jadwalPenyusutan(d, ctx.sekarang.getUTCFullYear(), ctx.sekarang.getUTCMonth() + 1);
        const penyusutan = jadwal.map((j) => ({ id: randomUUID(), asetId: id, ...j }));
        for (const s of penyusutan) groups.push(jurnalPenyusutan({ id: s.id, tanggal: endOfMonth(s.tahun, s.bulan), nominal: s.nominal, nama: d.namaAset }));
        out.rows.push({ excelRow, id, groups, penyusutan, data: { ...d, id } });
      } catch (e) { lewat(e, out.errors, excelRow); }
    });
  }
  out.errors.sort((a, b) => a.baris - b.baris);
  return out;
}

export interface HasilSimpan {
  batchId: string;
  status: "PROCESSED" | "FAILED";
  totalRows: number;
  successRows: number;
  failedRows: number;
  duplicateRows: number;
  categorizedRows: number;
  asetDidaftarkan: number;
  jurnalRows: number;
  diperbarui: number;
  tanpaPerubahan: number;
  peringatan: PeringatanUpload[];
  penyusutanOtomatis?: { bulanDiposting: number; galat?: string };
}

/** Simpan hasil siapkanUpload: UploadBatch + baris + jurnal dalam SATU transaksi. */
export async function simpanUpload(
  db: PrismaClient,
  filename: string,
  h: HasilSiap,
  akunByNama: Map<string, AkunRef>,
  hari?: Date
): Promise<HasilSimpan> {
  const batchId = randomUUID();
  const aman = filename.replace(/[^a-zA-Z0-9._\-\s]/g, "_").slice(0, 191);
  const errorDetails = [...h.errors, ...h.duplikat.map((d) => ({ ...d, pesan: `Dilewati: ${d.pesan}` }))].slice(0, 500);
  const gagal = h.errors.length;

  const lain = { diperbarui: 0, tanpaPerubahan: h.tanpaPerubahan, peringatan: h.peringatan };
  if (h.rows.length === 0 && h.pembaruanLiabilitas.length === 0 && h.pembaruanAset.length === 0) {
    await db.uploadBatch.create({
      data: { id: batchId, filename: aman, type: h.type, status: "FAILED", totalRows: h.totalRows, successRows: 0, failedRows: gagal, errorDetails: errorDetails as never },
    });
    return { batchId, status: "FAILED", totalRows: h.totalRows, successRows: 0, failedRows: gagal, duplicateRows: h.duplikat.length, categorizedRows: 0, asetDidaftarkan: 0, jurnalRows: 0, ...lain };
  }

  let jurnalRows = 0;
  try {
    await db.$transaction(async (tx) => {
      await tx.uploadBatch.create({
        data: { id: batchId, filename: aman, type: h.type, status: "PENDING", totalRows: h.totalRows, errorDetails: errorDetails as never },
      });
      const data = h.rows.map((r) => ({ ...r.data, uploadBatchId: batchId }));
      const chunks = <T,>(a: T[]) => Array.from({ length: Math.ceil(a.length / 500) }, (_, i) => a.slice(i * 500, i * 500 + 500));
      for (const c of chunks(data)) {
        switch (h.type) {
          case "PEMASUKAN": await tx.pemasukan.createMany({ data: c as never }); break;
          case "PENGELUARAN": await tx.pengeluaran.createMany({ data: c as never }); break;
          case "ASET": await tx.aset.createMany({ data: c as never }); break;
          case "PINDAH_AKUN": await tx.pindahAkun.createMany({ data: c as never }); break;
          case "LIABILITAS": await tx.liabilitas.createMany({ data: c as never }); break;
        }
      }
      for (const u of h.pembaruanLiabilitas) await tx.liabilitas.update({ where: { id: u.id }, data: u.data });
      for (const u of h.pembaruanAset) {
        await tx.aset.update({ where: { id: u.id }, data: u.data });
        await tx.asetHistory.create({ data: { asetId: u.id, action: "UPDATE", changes: u.changes as never, catatan: `Diperbarui dari unggahan ${aman}` } });
      }
      const asetBaru = h.rows.flatMap((r) => (r.aset ? [{ ...r.aset, uploadBatchId: batchId }] : []));
      for (const c of chunks(asetBaru)) await tx.aset.createMany({ data: c as never });
      const susut = h.rows.flatMap((r) => r.penyusutan);
      for (const c of chunks(susut)) await tx.penyusutanAset.createMany({ data: c });
      jurnalRows = await postJurnal(tx, h.rows.flatMap((r) => r.groups), akunByNama);
      await tx.uploadBatch.update({ where: { id: batchId }, data: { status: "PROCESSED", successRows: h.rows.length, failedRows: gagal } });
    }, { timeout: 120_000, maxWait: 15_000 });
  } catch (e) {
    // transaksi di-rollback: catat batch gagal agar muncul di riwayat upload
    await db.uploadBatch.create({
      data: { id: randomUUID(), filename: aman, type: h.type, status: "FAILED", totalRows: h.totalRows, successRows: 0, failedRows: h.totalRows,
        errorDetails: [{ baris: 0, pesan: e instanceof Error ? e.message.slice(0, 300) : "Gagal menyimpan." }] as never },
    });
    throw e;
  }

  let penyusutanOtomatis: { bulanDiposting: number; galat?: string } | undefined;
  if (h.type === "ASET" && (h.rows.length > 0 || h.pembaruanAset.length > 0)) {
    try {
      const resSusut = await postPenyusutanSampaiBulanIni(db, hari);
      penyusutanOtomatis = { bulanDiposting: resSusut.bulanDiposting };
    } catch (err) {
      const galat = err instanceof Error ? err.message : "Gagal memposting penyusutan otomatis.";
      console.error("[simpanUpload] Penyusutan otomatis gagal:", err);
      penyusutanOtomatis = { bulanDiposting: 0, galat };
    }
  }

  return {
    batchId,
    status: "PROCESSED",
    totalRows: h.totalRows,
    successRows: h.rows.length,
    failedRows: gagal,
    duplicateRows: h.duplikat.length,
    categorizedRows: h.dikategorikan,
    asetDidaftarkan: h.asetDidaftarkan,
    jurnalRows,
    diperbarui: h.diperbarui,
    tanpaPerubahan: h.tanpaPerubahan,
    peringatan: h.peringatan,
    ...(penyusutanOtomatis ? { penyusutanOtomatis } : {}),
  };
}

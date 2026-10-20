// Impor data database LAMA (hanya SELECT) -> database baru `finance`.
//   pnpm db:seed && pnpm db:import-legacy
// Idempoten: ID baris dibuat deterministik dari ID lama (createMany skipDuplicates) dan jurnal hanya dibuat
// untuk sumber yang belum punya jurnal. Setiap tabel diproses dalam satu transaksi, createMany per 500 baris.
// Kredensial database lama dibaca dari file .env project lama (LEGACY_ENV_PATH) dan TIDAK pernah dicetak.
import "dotenv/config";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { createPrismaClient } from "../lib/server/client";
import { deterministicId } from "../lib/server/ids";
import { toJakartaDate, endOfMonth } from "../lib/server/dates";
import { assignFingerprints } from "../lib/server/fingerprint";
import { getUsdIdrRate, toIdr } from "../lib/server/kurs";
import { matchRule } from "../lib/server/categorize";
import { jadwalPenyusutan } from "../lib/server/depresiasi";
import {
  JurnalError, jurnalLiabilitas, jurnalPenyusutan, jurnalPerolehanAset, jurnalTransaksiKas, jurnalTransfer,
  postJurnal, type JurnalGroup,
} from "../lib/server/jurnal";
import { muatAkun, muatRuleAktif } from "../lib/server/rules";
import type { PrismaClient } from "@prisma/client";

const CHUNK = 500;
const LEGACY_ENV = process.env.LEGACY_ENV_PATH ?? "/home/theo/Documents/magang/project/sigma_finance/.env";
const KATEGORI_ALIAS: Record<string, string> = { "Laba (Rugi) Berjalan": "Laba (Rugi) Berjalan diadjust" };

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);
const str = (v: unknown) => (v === null || v === undefined || v === "" ? null : String(v));
const cut = (s: string | null, n = 191) => (s === null ? null : s.slice(0, n));
const jakarta = (v: unknown) => toJakartaDate(new Date(v as string | Date));
const jakartaOrNull = (v: unknown) => (v ? jakarta(v) : null);

interface TabelLaporan {
  tabel: string; lama: number; baru: number; sudahAda: number; dilewati: { id: string; alasan: string }[]; catatan: string[];
}
const laporan: TabelLaporan[] = [];
const jurnalLaporan: { sumber: string; grup: number; baris: number; dilewati: { id: string; alasan: string }[] }[] = [];

async function chunked<T>(items: T[], fn: (c: T[]) => Promise<{ count: number }>): Promise<number> {
  let n = 0;
  for (let i = 0; i < items.length; i += CHUNK) n += (await fn(items.slice(i, i + CHUNK))).count;
  return n;
}

async function main() {
  const baruUrl = process.env.DATABASE_URL;
  if (!baruUrl) throw new Error("DATABASE_URL belum diset.");
  const legacyUrl = parse(readFileSync(LEGACY_ENV)).DATABASE_URL;
  if (!legacyUrl) throw new Error("DATABASE_URL project lama tidak ditemukan.");
  const lama = createPrismaClient(legacyUrl);
  const baru = createPrismaClient(baruUrl);
  const read = async (sql: string) => (await lama.$queryRawUnsafe<Row[]>(sql)); // HANYA SELECT

  try {
    const akunByNama = await muatAkun(baru);
    for (const n of ["Kas Berjalan", "Aset Tetap", "Modal Pemilik", "Laba (Rugi) Berjalan diadjust"])
      if (!akunByNama.has(n)) throw new Error(`KategoriTujuan "${n}" belum ada. Jalankan pnpm db:seed dahulu.`);

    // ── 1. UploadBatch ───────────────────────────────────
    const batches = await read("SELECT * FROM UploadBatch ORDER BY createdAt, id");
    const batchId = (legacyId: unknown) => deterministicId("UploadBatch", String(legacyId));
    await runTable("UploadBatch", batches.length, baru, async (tx, rep) => {
      const data = batches.map((b) => ({
        id: batchId(b.id), filename: String(b.filename).slice(0, 191), type: b.type as never, status: b.status as never,
        totalRows: num(b.totalRows), successRows: b.status === "PROCESSED" ? num(b.totalRows) : 0, failedRows: 0,
        createdAt: new Date(b.createdAt as string), updatedAt: new Date(b.updatedAt as string),
      }));
      rep.baru = await chunked(data, (c) => tx.uploadBatch.createMany({ data: c, skipDuplicates: true }));
      rep.catatan.push("failedRows=0 & errorDetails=null: database lama tidak menyimpan rincian baris gagal.");
    });

    // ── 2. CategorizationRule ────────────────────────────
    const rulesLama = await read("SELECT * FROM CategorizationRule ORDER BY createdAt, id");
    await runTable("CategorizationRule", rulesLama.length, baru, async (tx, rep) => {
      const kat = await tx.kategoriTujuan.findMany();
      const byNama = new Map(kat.map((k) => [k.nama, k]));
      const find = (n: unknown) => byNama.get(KATEGORI_ALIAS[String(n)] ?? String(n));
      const data: never[] = [];
      for (const r of rulesLama) {
        const tujuan = find(r.kategoriTujuan);
        if (!tujuan) { rep.dilewati.push({ id: String(r.id), alasan: `kategoriTujuan "${r.kategoriTujuan}" tidak ada di KategoriTujuan` }); continue; }
        const terdampak = r.kategoriTujuanTerdampak ? find(r.kategoriTujuanTerdampak) : null;
        if (r.kategoriTujuanTerdampak && !terdampak) { rep.dilewati.push({ id: String(r.id), alasan: `kategoriTujuanTerdampak "${r.kategoriTujuanTerdampak}" tidak ada` }); continue; }
        if (tujuan.kategoriNeraca !== r.kategoriNeraca) rep.catatan.push(`rule ${r.id}: kategoriNeraca lama ${r.kategoriNeraca} != pilar ${tujuan.kategoriNeraca} (dipakai pilar master)`);
        data.push({
          id: deterministicId("CategorizationRule", String(r.id)), keyword: String(r.keyword), type: r.type, targetValue: String(r.targetValue),
          kategoriTujuanId: tujuan.id, logikaPerhitungan: r.logikaPerhitungan, kategoriTujuanTerdampakId: terdampak?.id ?? null,
          priority: num(r.priority), isActive: Boolean(r.isActive),
          createdAt: new Date(r.createdAt as string), updatedAt: new Date(r.updatedAt as string),
        } as never);
      }
      rep.baru = await chunked(data, (c) => tx.categorizationRule.createMany({ data: c, skipDuplicates: true }));
    });

    // ── 3. Pemasukan ─────────────────────────────────────
    const pem = await read("SELECT * FROM Pemasukan ORDER BY createdAt, id");
    await runTable("Pemasukan", pem.length, baru, async (tx, rep) => {
      const tgl = pem.map((r) => jakarta(r.tanggal));
      const fps = assignFingerprints(pem.map((r, i) => ({ r, i })), ({ r, i }) => ({
        tanggal: tgl[i], nominal: num(r.total), keterangan: String(r.keterangan), akun: String(r.akunTujuan),
      }));
      const data = pem.map((r, i) => {
        if (num(r.total) - num(r.diterima) !== num(r.sisa)) rep.catatan.push(`pemasukan ${r.id}: sisa lama != total-diterima (sisa tidak disimpan)`);
        return {
          id: deterministicId("Pemasukan", String(r.id)), tanggal: tgl[i], keterangan: String(r.keterangan), noReferensi: null,
          liniBisnis: String(r.liniBisnis).slice(0, 191), akunTujuan: String(r.akunTujuan).slice(0, 191),
          mataUang: String(r.mataUang).toUpperCase().slice(0, 3), project: cut(str(r.project)),
          total: num(r.total), diterima: num(r.diterima), status: r.status as never, jumlahPembayaran: num(r.jumlahPembayaran) || 1,
          catatan: str(r.catatan), fingerprint: fps[i], uploadBatchId: batchId(r.uploadBatchId), createdAt: new Date(r.createdAt as string),
        };
      });
      rep.baru = await chunked(data, (c) => tx.pemasukan.createMany({ data: c, skipDuplicates: true }));
    });

    // ── 4. Pengeluaran ───────────────────────────────────
    const peng = await read("SELECT * FROM Pengeluaran ORDER BY createdAt, id");
    await runTable("Pengeluaran", peng.length, baru, async (tx, rep) => {
      const tgl = peng.map((r) => jakarta(r.tanggal));
      const fps = assignFingerprints(peng.map((r, i) => ({ r, i })), ({ r, i }) => ({
        tanggal: tgl[i], nominal: num(r.nominal), keterangan: String(r.nama), akun: String(r.sumberAkun),
      }));
      const data = peng.map((r, i) => ({
        id: deterministicId("Pengeluaran", String(r.id)), tanggal: tgl[i], nama: String(r.nama).slice(0, 191), noReferensi: null,
        kategori: String(r.kategori).slice(0, 191), sumberAkun: String(r.sumberAkun).slice(0, 191),
        mataUang: String(r.mataUang).toUpperCase().slice(0, 3), project: cut(str(r.project)), nominal: num(r.nominal),
        catatan: str(r.catatan), fingerprint: fps[i], uploadBatchId: batchId(r.uploadBatchId), createdAt: new Date(r.createdAt as string),
      }));
      rep.baru = await chunked(data, (c) => tx.pengeluaran.createMany({ data: c, skipDuplicates: true }));
    });

    // ── 5. Aset ──────────────────────────────────────────
    const aset = await read("SELECT * FROM Aset ORDER BY createdAt, id");
    await runTable("Aset", aset.length, baru, async (tx, rep) => {
      const kodePakai = new Set<string>();
      const data = aset.map((r) => {
        let kode = str(r.kode);
        let ket = str(r.keterangan);
        if (kode !== null) {
          if (kodePakai.has(kode)) {
            rep.catatan.push(`aset ${r.id}: kode "${kode}" duplikat (kolom kode kini UNIK) -> kode dikosongkan, kode asli dicatat di keterangan`);
            ket = `${ket ? ket + " | " : ""}[Kode asli bentrok: ${kode}]`;
            kode = null;
          } else kodePakai.add(kode);
        }
        return {
          id: deterministicId("Aset", String(r.id)), namaAset: String(r.namaAset).slice(0, 191), kode: cut(kode), noSeri: null,
          spesifikasi: str(r.spesifikasi), lokasi: cut(str(r.lokasi)), supplier: null, hargaBeli: num(r.hargaBeli), keterangan: ket,
          tahunPembelian: jakartaOrNull(r.tahunPembelian), umurEkonomisThn: r.umurEkonomisThn === null ? null : num(r.umurEkonomisThn),
          nilaiResidu: r.nilaiResidu === null ? null : num(r.nilaiResidu), imageUrl: cut(str(r.imageUrl)),
          uploadBatchId: batchId(r.uploadBatchId), createdAt: new Date(r.createdAt as string), updatedAt: new Date(r.updatedAt as string),
        };
      });
      rep.baru = await chunked(data, (c) => tx.aset.createMany({ data: c, skipDuplicates: true }));
    });

    // ── 5b. AsetHistory (changes TEXT -> JSON) ───────────
    const hist = await read("SELECT * FROM AsetHistory ORDER BY createdAt, id");
    await runTable("AsetHistory", hist.length, baru, async (tx, rep) => {
      const asetAda = new Set(aset.map((a) => String(a.id)));
      const data: never[] = [];
      for (const h of hist) {
        if (!asetAda.has(String(h.asetId))) { rep.dilewati.push({ id: String(h.id), alasan: `asetId ${h.asetId} tidak ada di Aset` }); continue; }
        let changes: unknown;
        try { changes = JSON.parse(String(h.changes)); } catch { changes = { raw: String(h.changes) }; rep.catatan.push(`history ${h.id}: changes bukan JSON valid, disimpan sebagai {raw}`); }
        data.push({
          id: deterministicId("AsetHistory", String(h.id)), asetId: deterministicId("Aset", String(h.asetId)), action: String(h.action),
          changes: changes as never, catatan: str(h.catatan), createdAt: new Date(h.createdAt as string),
        } as never);
      }
      rep.baru = await chunked(data, (c) => tx.asetHistory.createMany({ data: c, skipDuplicates: true }));
    });

    // ── 6. PindahAkun ────────────────────────────────────
    const pin = await read("SELECT * FROM PindahAkun ORDER BY createdAt, id");
    await runTable("PindahAkun", pin.length, baru, async (tx, rep) => {
      const tgl = pin.map((r) => jakarta(r.tanggal));
      const fps = assignFingerprints(pin.map((r, i) => ({ r, i })), ({ r, i }) => ({
        tanggal: tgl[i], nominal: num(r.nominal), keterangan: str(r.catatan), akun: `${r.dariAkun}>${r.keAkun}`,
      }));
      const data = pin.map((r, i) => ({
        id: deterministicId("PindahAkun", String(r.id)), tanggal: tgl[i], dariAkun: String(r.dariAkun).slice(0, 191),
        mataUangAsal: String(r.mataUangAsal).toUpperCase().slice(0, 3), keAkun: String(r.keAkun).slice(0, 191),
        mataUangTujuan: String(r.mataUangTujuan).toUpperCase().slice(0, 3), nominal: num(r.nominal), nominalTujuan: null,
        catatan: str(r.catatan), fingerprint: fps[i], uploadBatchId: batchId(r.uploadBatchId), createdAt: new Date(r.createdAt as string),
      }));
      rep.baru = await chunked(data, (c) => tx.pindahAkun.createMany({ data: c, skipDuplicates: true }));
    });

    // ── 7. Liabilitas ────────────────────────────────────
    const lia = await read("SELECT * FROM Liabilitas ORDER BY createdAt, id");
    await runTable("Liabilitas", lia.length, baru, async (tx, rep) => {
      const data = lia.map((r) => {
        if (num(r.nominal) - num(r.terbayar) !== num(r.sisa)) rep.catatan.push(`liabilitas ${r.id}: sisa lama != nominal-terbayar (sisa tidak disimpan)`);
        return {
          id: deterministicId("Liabilitas", String(r.id)), tanggal: jakarta(r.tanggal), nama: String(r.nama).slice(0, 191),
          kategori: String(r.kategori).slice(0, 191), pihakPemberi: cut(str(r.pihakPemberi)), noReferensi: null,
          jatuhTempo: jakartaOrNull(r.jatuhTempo), nominal: num(r.nominal), terbayar: num(r.terbayar), bungaPersen: null,
          mataUang: String(r.mataUang).toUpperCase().slice(0, 3), status: r.status as never, catatan: str(r.catatan),
          uploadBatchId: batchId(r.uploadBatchId), createdAt: new Date(r.createdAt as string), updatedAt: new Date(r.updatedAt as string),
        };
      });
      rep.baru = await chunked(data, (c) => tx.liabilitas.createMany({ data: c, skipDuplicates: true }));
    });

    // ══ JURNAL (lewat lib/server/jurnal.ts) ══════════════
    const rate = await getUsdIdrRate();
    console.log(`\nKurs USD->IDR untuk konversi jurnal: ${rate}`);
    const rules = await muatRuleAktif(baru);
    const sampai = new Date();
    const sampaiTahun = sampai.getUTCFullYear();
    const sampaiBulan = sampai.getUTCMonth() + 1;

    const sudahPunya = async (kolom: "pemasukanId" | "pengeluaranId" | "pindahAkunId" | "liabilitasId" | "asetId" | "penyusutanId") => {
      const rows = await baru.jurnalNeraca.findMany({ where: { [kolom]: { not: null } }, select: { [kolom]: true }, distinct: [kolom] });
      return new Set(rows.map((r) => (r as Record<string, string>)[kolom]));
    };
    const posting = async (sumber: string, build: () => Promise<{ groups: JurnalGroup[]; dilewati: { id: string; alasan: string }[]; pre?: (tx: PrismaClient) => Promise<void> }>) => {
      const { groups, dilewati } = await build();
      const baris = await baru.$transaction(async (tx) => postJurnal(tx, groups, akunByNama, CHUNK), { timeout: 300_000, maxWait: 30_000 });
      jurnalLaporan.push({ sumber, grup: groups.length, baris, dilewati });
    };

    await posting("PEMASUKAN", async () => {
      const ada = await sudahPunya("pemasukanId");
      const rows = await baru.pemasukan.findMany({ where: { id: { notIn: [...ada] } }, orderBy: [{ tanggal: "asc" }, { id: "asc" }] });
      const rp = rules.filter((r) => r.type === "PEMASUKAN");
      const groups: JurnalGroup[] = []; const dilewati: { id: string; alasan: string }[] = [];
      for (const r of rows) {
        const nominalAsli = Number(r.diterima) > 0 ? Number(r.diterima) : 0;
        if (nominalAsli <= 0) { dilewati.push({ id: r.id, alasan: "diterima = 0 (belum ada kas masuk; tidak ada akun piutang)" }); continue; }
        try {
          groups.push(jurnalTransaksiKas({ tipe: "PEMASUKAN", id: r.id, tanggal: r.tanggal, nominal: toIdr(nominalAsli, r.mataUang, rate), deskripsi: r.keterangan.slice(0, 191), rule: matchRule(r.keterangan, rp) }));
        } catch (e) { if (e instanceof JurnalError) dilewati.push({ id: r.id, alasan: e.message }); else throw e; }
      }
      return { groups, dilewati };
    });

    await posting("PENGELUARAN", async () => {
      const ada = await sudahPunya("pengeluaranId");
      const rows = await baru.pengeluaran.findMany({ where: { id: { notIn: [...ada] } }, orderBy: [{ tanggal: "asc" }, { id: "asc" }] });
      const rp = rules.filter((r) => r.type === "PENGELUARAN");
      const groups: JurnalGroup[] = []; const dilewati: { id: string; alasan: string }[] = [];
      for (const r of rows) {
        try {
          groups.push(jurnalTransaksiKas({ tipe: "PENGELUARAN", id: r.id, tanggal: r.tanggal, nominal: toIdr(Number(r.nominal), r.mataUang, rate), deskripsi: r.nama.slice(0, 191), rule: matchRule(r.nama, rp) }));
        } catch (e) { if (e instanceof JurnalError) dilewati.push({ id: r.id, alasan: e.message }); else throw e; }
      }
      return { groups, dilewati };
    });

    await posting("TRANSFER", async () => {
      const ada = await sudahPunya("pindahAkunId");
      const rows = await baru.pindahAkun.findMany({ where: { id: { notIn: [...ada] } }, orderBy: [{ tanggal: "asc" }, { id: "asc" }] });
      const groups: JurnalGroup[] = []; const dilewati: { id: string; alasan: string }[] = [];
      for (const r of rows) {
        try {
          const keluar = toIdr(Number(r.nominal), r.mataUangAsal, rate);
          const masuk = r.nominalTujuan !== null ? toIdr(Number(r.nominalTujuan), r.mataUangTujuan, rate) : r.mataUangAsal === r.mataUangTujuan ? keluar : toIdr(Number(r.nominal), r.mataUangTujuan, rate);
          groups.push(jurnalTransfer({ id: r.id, tanggal: r.tanggal, dariAkun: r.dariAkun, keAkun: r.keAkun, nominalKeluar: keluar, nominalMasuk: masuk }));
        } catch (e) { if (e instanceof JurnalError) dilewati.push({ id: r.id, alasan: e.message }); else throw e; }
      }
      return { groups, dilewati };
    });

    await posting("LIABILITAS (saldo hutang = nominal - terbayar)", async () => {
      const ada = await sudahPunya("liabilitasId");
      const rows = await baru.liabilitas.findMany({ where: { id: { notIn: [...ada] } }, orderBy: [{ tanggal: "asc" }, { id: "asc" }] });
      const groups: JurnalGroup[] = []; const dilewati: { id: string; alasan: string }[] = [];
      for (const r of rows) {
        const sisa = toIdr(Number(r.nominal) - Number(r.terbayar), r.mataUang, rate);
        if (sisa <= 0) { dilewati.push({ id: r.id, alasan: `sisa = 0 (${r.status}); tidak ada saldo hutang untuk dijurnal` }); continue; }
        const akun = akunByNama.get(r.kategori);
        if (!akun || akun.kategoriNeraca !== "LIABILITAS") { dilewati.push({ id: r.id, alasan: `kategori "${r.kategori}" bukan KategoriTujuan LIABILITAS` }); continue; }
        groups.push(jurnalLiabilitas({ id: r.id, tanggal: r.tanggal, kategori: r.kategori, sisa, nama: r.nama }));
      }
      return { groups, dilewati };
    });

    // Aset: perolehan + PenyusutanAset (baris bulanan) + jurnal penyusutan
    {
      const ada = await sudahPunya("asetId");
      const rows = await baru.aset.findMany({ where: { id: { notIn: [...ada] } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
      const groups: JurnalGroup[] = []; const dilewati: { id: string; alasan: string }[] = [];
      for (const r of rows) {
        const tanggal = r.tahunPembelian ?? toJakartaDate(r.createdAt);
        if (Number(r.hargaBeli) <= 0) { dilewati.push({ id: r.id, alasan: "hargaBeli <= 0" }); continue; }
        groups.push(jurnalPerolehanAset({ id: r.id, tanggal, hargaBeli: Number(r.hargaBeli), nama: r.namaAset }));
      }
      await posting("ASET (perolehan)", async () => ({ groups, dilewati }));

      // penyusutan untuk SEMUA aset lengkap yang belum punya jadwal
      const adaSusut = await sudahPunya("penyusutanId");
      const semua = await baru.aset.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
      const punyaBaris = new Set((await baru.penyusutanAset.findMany({ select: { asetId: true }, distinct: ["asetId"] })).map((x) => x.asetId));
      const susutRows: { id: string; asetId: string; tahun: number; bulan: number; nominal: number }[] = [];
      const gSusut: JurnalGroup[] = []; const lewatSusut: { id: string; alasan: string }[] = [];
      let tanpaData = 0;
      for (const a of semua) {
        const jadwal = jadwalPenyusutan({ hargaBeli: Number(a.hargaBeli), nilaiResidu: a.nilaiResidu === null ? null : Number(a.nilaiResidu), umurEkonomisThn: a.umurEkonomisThn, tahunPembelian: a.tahunPembelian }, sampaiTahun, sampaiBulan);
        if (jadwal.length === 0) { tanpaData++; continue; }
        if (punyaBaris.has(a.id)) continue;
        for (const j of jadwal) {
          const id = deterministicId("PenyusutanAset", `${a.id}|${j.tahun}|${j.bulan}`);
          susutRows.push({ id, asetId: a.id, tahun: j.tahun, bulan: j.bulan, nominal: j.nominal });
          if (!adaSusut.has(id)) gSusut.push(jurnalPenyusutan({ id, tanggal: endOfMonth(j.tahun, j.bulan), nominal: j.nominal, nama: a.namaAset }));
        }
      }
      await baru.$transaction(async (tx) => {
        await chunked(susutRows, (c) => tx.penyusutanAset.createMany({ data: c, skipDuplicates: true }));
        await postJurnal(tx, gSusut, akunByNama, CHUNK);
      }, { timeout: 300_000, maxWait: 30_000 });
      jurnalLaporan.push({ sumber: `PENYUSUTAN (${susutRows.length} baris PenyusutanAset; s.d. ${sampaiTahun}-${String(sampaiBulan).padStart(2, "0")}; ${tanpaData} aset tanpa data umur/residu/tanggal tidak disusutkan)`, grup: gSusut.length, baris: gSusut.length * 2, dilewati: lewatSusut });
    }

    cetakLaporan();
  } finally {
    await lama.$disconnect();
    await baru.$disconnect();
  }
}

async function runTable(
  tabel: string, jumlahLama: number, baru: PrismaClient,
  fn: (tx: Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0], rep: TabelLaporan) => Promise<void>,
) {
  const rep: TabelLaporan = { tabel, lama: jumlahLama, baru: 0, sudahAda: 0, dilewati: [], catatan: [] };
  await baru.$transaction(async (tx) => { await fn(tx, rep); }, { timeout: 300_000, maxWait: 30_000 });
  rep.sudahAda = jumlahLama - rep.dilewati.length - rep.baru;
  laporan.push(rep);
  console.log(`[${tabel}] lama=${jumlahLama} disisipkan=${rep.baru} sudah-ada=${rep.sudahAda} dilewati=${rep.dilewati.length}`);
}

function cetakLaporan() {
  console.log("\n══════ LAPORAN IMPOR ══════");
  for (const r of laporan) {
    console.log(`${r.tabel.padEnd(20)} lama=${String(r.lama).padStart(4)}  baru=${String(r.baru).padStart(4)}  sudah-ada=${String(r.sudahAda).padStart(4)}  dilewati=${r.dilewati.length}`);
    for (const d of r.dilewati) console.log(`   DILEWATI ${d.id}: ${d.alasan}`);
    const uniq = [...new Set(r.catatan.map((c) => c.replace(/[0-9a-f-]{36}/g, "<id>")))];
    if (r.catatan.length) console.log(`   catatan: ${r.catatan.length} (${uniq.length} jenis)`);
    for (const c of r.catatan.slice(0, 25)) console.log(`   - ${c}`);
  }
  console.log("\n══════ JURNAL ══════");
  for (const j of jurnalLaporan) {
    console.log(`${j.sumber}: grup=${j.grup} baris=${j.baris} dilewati=${j.dilewati.length}`);
    for (const d of j.dilewati) console.log(`   DILEWATI ${d.id}: ${d.alasan}`);
  }
}

main().catch((e) => { console.error(e instanceof Error ? `${e.name}: ${e.message}` : e); process.exit(1); });

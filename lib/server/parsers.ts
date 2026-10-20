// Parser CSV/XLSX per tipe (port lib/parsers.ts lama). Murni: Buffer -> baris + galat per baris.
// Kolom (header baris 1): lihat KOLOM di bawah. Nomor baris = nomor baris di Excel/CSV.
import * as XLSX from "xlsx";

export interface BarisGalat { baris: number; pesan: string }
export interface Hasil<T> { rows: { excelRow: number; data: T }[]; errors: BarisGalat[] }

export interface PemasukanRow {
  tanggal: Date; keterangan: string; noReferensi: string | null; liniBisnis: string; akunTujuan: string; mataUang: string;
  project: string | null; total: number; diterima: number; status: "LUNAS" | "BELUM_LUNAS" | "SEBAGIAN"; jumlahPembayaran: number; catatan: string | null;
}
export interface PengeluaranRow {
  tanggal: Date; nama: string; noReferensi: string | null; kategori: string; sumberAkun: string; mataUang: string;
  project: string | null; nominal: number; catatan: string | null;
}
export interface AsetRow {
  namaAset: string; kode: string | null; noSeri: string | null; spesifikasi: string | null; lokasi: string | null; supplier: string | null;
  hargaBeli: number; keterangan: string | null; tahunPembelian: Date | null; umurEkonomisThn: number | null; nilaiResidu: number | null; imageUrl: string | null;
}
export interface PindahAkunRow {
  tanggal: Date; dariAkun: string; mataUangAsal: string; keAkun: string; mataUangTujuan: string; nominal: number; nominalTujuan: number | null; catatan: string | null;
}
export interface LiabilitasRow {
  tanggal: Date; nama: string; kategori: string; pihakPemberi: string | null; noReferensi: string | null; jatuhTempo: Date | null;
  nominal: number; terbayar: number; bungaPersen: number | null; mataUang: string; status: "LUNAS" | "BELUM_LUNAS" | "SEBAGIAN"; catatan: string | null;
}

// ─── Helper sel ──────────────────────────────────────────
type Raw = Record<string, unknown>;
const kosong = (v: unknown) => v === null || v === undefined || String(v).trim() === "";
const teks = (v: unknown): string | null => (kosong(v) ? null : String(v).trim());

class SelGalat extends Error {}

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const validYmd = (y: number, m: number, d: number) => {
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const t = utc(y, m, d);
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d; // tolak 31/02 dsb.
};

/** Tanggal -> Date (UTC midnight). Terima serial Excel, DD/MM/YYYY, YYYY-MM-DD, atau Date. */
export function parseTanggal(v: unknown, kolom: string): Date {
  if (v instanceof Date && !isNaN(v.getTime())) return utc(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === "number") {
    const info = XLSX.SSF.parse_date_code(v);
    if (info && validYmd(info.y, info.m, info.d)) return utc(info.y, info.m, info.d);
  }
  if (typeof v === "string") {
    const s = v.trim();
    let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
    if (m && validYmd(+m[3], +m[2], +m[1])) return utc(+m[3], +m[2], +m[1]);
    m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m && validYmd(+m[1], +m[2], +m[3])) return utc(+m[1], +m[2], +m[3]);
  }
  throw new SelGalat(`kolom "${kolom}" tidak valid (${JSON.stringify(v)}). Gunakan DD/MM/YYYY.`);
}
const tanggalOpsional = (v: unknown, kolom: string) => (kosong(v) ? null : parseTanggal(v, kolom));

/** Angka: terima "1.000.000", "1,234.56", "1.234,56", "Rp 5.000", angka murni. */
export function parseAngka(v: unknown, kolom: string): number {
  if (typeof v === "number") return v;
  if (kosong(v)) return 0;
  let s = String(v).replace(/[Rp$€£¥₹\s]/gi, "");
  if (/^-?\d{1,3}\.\d{3}$/.test(s)) s = s.replace(".", ""); // "1.500" = seribu lima ratus (format Indonesia)
  const dots = (s.match(/\./g) || []).length;
  const commas = (s.match(/,/g) || []).length;
  if (dots > 1) s = s.replace(/\./g, "").replace(",", ".");
  else if (dots === 1 && commas > 0) s = s.lastIndexOf(".") > s.lastIndexOf(",") ? s.replace(/,/g, "") : s.replace(/\./g, "").replace(",", ".");
  else if (commas === 1 && dots === 0) s = (s.split(",")[1] ?? "").length <= 2 ? s.replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n)) throw new SelGalat(`kolom "${kolom}" bukan angka (${JSON.stringify(v)}).`);
  return n;
}
const angkaOpsional = (v: unknown, kolom: string) => (kosong(v) ? null : parseAngka(v, kolom));

function wajib(v: unknown, kolom: string): string {
  const t = teks(v);
  if (t === null) throw new SelGalat(`kolom "${kolom}" wajib diisi.`);
  return t;
}
function positif(n: number, kolom: string): number {
  if (!(n > 0)) throw new SelGalat(`kolom "${kolom}" harus > 0.`);
  return n;
}
function mataUang(v: unknown): string {
  const m = (teks(v) ?? "IDR").toUpperCase();
  if (!/^[A-Z]{3}$/.test(m)) throw new SelGalat(`kolom "Mata Uang" harus kode 3 huruf (${JSON.stringify(v)}).`);
  return m;
}
function statusBayar(raw: unknown, terima: number, total: number): "LUNAS" | "BELUM_LUNAS" | "SEBAGIAN" {
  const s = (teks(raw) ?? "").toLowerCase().replace(/\s+/g, "_");
  if (s === "lunas") return "LUNAS";
  if (s === "sebagian") return "SEBAGIAN";
  if (s === "belum_lunas") return "BELUM_LUNAS";
  return terima >= total && total > 0 ? "LUNAS" : terima > 0 ? "SEBAGIAN" : "BELUM_LUNAS";
}

// ─── Pembaca sheet ───────────────────────────────────────
const RINGKASAN = /^\s*(grand\s*)?(sub\s*)?(total|jumlah)\s*:?\s*$/i;

/** CSV -> baris objek (semua nilai string, header = baris 1). Mendukung BOM, kutip ganda, CRLF, pemisah , atau ; */
export function parseCsv(text: string): Raw[] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const delim = (firstLine.match(/;/g) ?? []).length > (firstLine.match(/,/g) ?? []).length ? ";" : ",";
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQ = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
      else cell += c;
    } else if (c === '"') inQ = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = ""; records.push(row); row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); records.push(row); }
  if (records.length === 0) return [];
  const header = records[0].map((h) => h.trim());
  return records.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

/** Berkas biner XLSX (ZIP "PK") atau XLS lama (OLE2 D0CF11E0); selain itu dianggap CSV teks. */
function bukanCsv(b: Buffer): boolean {
  return (b[0] === 0x50 && b[1] === 0x4b) || (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0);
}

function bacaBaris(buffer: Buffer, kunci: string[]): { row: Raw; excelRow: number }[] {
  // CSV dibaca sendiri: SheetJS mengubah "1.500" menjadi 1,5 sehingga angka format Indonesia rusak.
  let rows: Raw[];
  if (bukanCsv(buffer)) {
    const wb = XLSX.read(buffer, { type: "buffer", cellDates: false, raw: true });
    if (wb.SheetNames.length === 0) return [];
    rows = XLSX.utils.sheet_to_json<Raw>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
  } else {
    rows = parseCsv(buffer.toString("utf8"));
  }
  return rows
    .map((row, i) => ({ row, excelRow: i + 2 }))
    .filter(({ row }) =>
      !Object.values(row).every(kosong) &&
      !kunci.every((k) => kosong(row[k])) &&
      !kunci.some((k) => typeof row[k] === "string" && RINGKASAN.test(row[k] as string)));
}

function proses<T>(buffer: Buffer, kunci: string[], map: (r: Raw) => T): Hasil<T> {
  const out: Hasil<T> = { rows: [], errors: [] };
  for (const { row, excelRow } of bacaBaris(buffer, kunci)) {
    try { out.rows.push({ excelRow, data: map(row) }); }
    catch (e) {
      if (e instanceof SelGalat) out.errors.push({ baris: excelRow, pesan: e.message });
      else throw e;
    }
  }
  return out;
}

// ─── Parser per tipe ─────────────────────────────────────
export const KOLOM = {
  PEMASUKAN: ["Tanggal", "Keterangan", "No Referensi", "Lini Bisnis", "Akun Tujuan", "Mata Uang", "Project", "Total", "Diterima", "Status", "Jumlah Pembayaran", "Catatan"],
  PENGELUARAN: ["Tanggal", "Nama", "No Referensi", "Kategori", "Sumber Akun", "Mata Uang", "Project", "Nominal", "Catatan"],
  ASET: ["Nama Aset", "Kode", "No Seri", "Spesifikasi", "Lokasi", "Supplier", "Harga Beli", "Keterangan", "Tahun Pembelian", "Umur Ekonomis (Tahun)", "Nilai Residu", "Image URL"],
  PINDAH_AKUN: ["Tanggal", "Dari Akun", "Mata Uang Asal", "Ke Akun", "Mata Uang Tujuan", "Nominal", "Nominal Tujuan", "Catatan"],
  LIABILITAS: ["Tanggal", "Nama", "Kategori", "Pihak Pemberi", "No Referensi", "Jatuh Tempo", "Nominal", "Terbayar", "Bunga Persen", "Mata Uang", "Status", "Catatan"],
} as const;

export function parsePemasukan(buf: Buffer): Hasil<PemasukanRow> {
  return proses(buf, ["Tanggal", "Keterangan", "Total"], (r) => {
    const total = positif(parseAngka(r["Total"], "Total"), "Total");
    const diterima = kosong(r["Diterima"]) && /^\s*lunas\s*$/i.test(String(r["Status"] ?? "")) ? total : parseAngka(r["Diterima"], "Diterima");
    if (diterima < 0) throw new SelGalat('kolom "Diterima" tidak boleh negatif.');
    return {
      tanggal: parseTanggal(r["Tanggal"], "Tanggal"), keterangan: wajib(r["Keterangan"], "Keterangan"), noReferensi: teks(r["No Referensi"]),
      liniBisnis: teks(r["Lini Bisnis"]) ?? "", akunTujuan: teks(r["Akun Tujuan"]) ?? "", mataUang: mataUang(r["Mata Uang"]),
      project: teks(r["Project"]), total, diterima, status: statusBayar(r["Status"], diterima, total),
      jumlahPembayaran: Math.max(1, Math.round(parseAngka(r["Jumlah Pembayaran"], "Jumlah Pembayaran")) || 1), catatan: teks(r["Catatan"]),
    };
  });
}

export function parsePengeluaran(buf: Buffer): Hasil<PengeluaranRow> {
  return proses(buf, ["Tanggal", "Nama", "Nominal"], (r) => ({
    tanggal: parseTanggal(r["Tanggal"], "Tanggal"), nama: wajib(r["Nama"], "Nama"), noReferensi: teks(r["No Referensi"]),
    kategori: teks(r["Kategori"]) ?? "", sumberAkun: teks(r["Sumber Akun"]) ?? "", mataUang: mataUang(r["Mata Uang"]),
    project: teks(r["Project"]), nominal: positif(parseAngka(r["Nominal"], "Nominal"), "Nominal"), catatan: teks(r["Catatan"]),
  }));
}

export function parseAset(buf: Buffer): Hasil<AsetRow> {
  return proses(buf, ["Nama Aset", "Harga Beli"], (r) => {
    const umur = angkaOpsional(r["Umur Ekonomis (Tahun)"], "Umur Ekonomis (Tahun)");
    const residu = angkaOpsional(r["Nilai Residu"], "Nilai Residu");
    if (umur !== null && umur <= 0) throw new SelGalat('kolom "Umur Ekonomis (Tahun)" harus > 0.');
    if (residu !== null && residu < 0) throw new SelGalat('kolom "Nilai Residu" tidak boleh negatif.');
    return {
      namaAset: wajib(r["Nama Aset"], "Nama Aset"), kode: teks(r["Kode"]), noSeri: teks(r["No Seri"]), spesifikasi: teks(r["Spesifikasi"]),
      lokasi: teks(r["Lokasi"]), supplier: teks(r["Supplier"]), hargaBeli: positif(parseAngka(r["Harga Beli"], "Harga Beli"), "Harga Beli"),
      keterangan: teks(r["Keterangan"]), tahunPembelian: tanggalOpsional(r["Tahun Pembelian"], "Tahun Pembelian"),
      umurEkonomisThn: umur, nilaiResidu: residu, imageUrl: teks(r["Image URL"]),
    };
  });
}

export function parsePindahAkun(buf: Buffer): Hasil<PindahAkunRow> {
  return proses(buf, ["Tanggal", "Dari Akun", "Ke Akun", "Nominal"], (r) => ({
    tanggal: parseTanggal(r["Tanggal"], "Tanggal"), dariAkun: wajib(r["Dari Akun"], "Dari Akun"), mataUangAsal: mataUang(r["Mata Uang Asal"]),
    keAkun: wajib(r["Ke Akun"], "Ke Akun"), mataUangTujuan: mataUang(r["Mata Uang Tujuan"]),
    nominal: positif(parseAngka(r["Nominal"], "Nominal"), "Nominal"), nominalTujuan: angkaOpsional(r["Nominal Tujuan"], "Nominal Tujuan"), catatan: teks(r["Catatan"]),
  }));
}

export function parseLiabilitas(buf: Buffer): Hasil<LiabilitasRow> {
  return proses(buf, ["Tanggal", "Nama", "Nominal"], (r) => {
    const nominal = positif(parseAngka(r["Nominal"], "Nominal"), "Nominal");
    const terbayar = parseAngka(r["Terbayar"], "Terbayar");
    if (terbayar < 0 || terbayar > nominal) throw new SelGalat('kolom "Terbayar" harus antara 0 dan Nominal.');
    return {
      tanggal: parseTanggal(r["Tanggal"], "Tanggal"), nama: wajib(r["Nama"], "Nama"), kategori: teks(r["Kategori"]) ?? "Hutang Usaha",
      pihakPemberi: teks(r["Pihak Pemberi"] ?? r["Kreditor"]), noReferensi: teks(r["No Referensi"]),
      jatuhTempo: tanggalOpsional(r["Jatuh Tempo"] ?? r["Tanggal Jatuh Tempo"], "Jatuh Tempo"), nominal, terbayar,
      bungaPersen: angkaOpsional(r["Bunga Persen"], "Bunga Persen"), mataUang: mataUang(r["Mata Uang"]),
      status: statusBayar(r["Status"], terbayar, nominal) === "LUNAS" && terbayar < nominal ? "SEBAGIAN" : statusBayar(r["Status"], terbayar, nominal),
      catatan: teks(r["Catatan"]),
    };
  });
}

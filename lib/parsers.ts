import * as XLSX from "xlsx";

// ─── Types ────────────────────────────────────────────────

export interface PemasukanRow {
  tanggal: Date;
  keterangan: string;
  liniBisnis: string;
  akunTujuan: string;
  mataUang: string;
  project: string | null;
  total: number;
  diterima: number;
  sisa: number;
  status: "LUNAS" | "BELUM_LUNAS" | "SEBAGIAN";
  jumlahPembayaran: number;
  catatan: string | null;
}

export interface PengeluaranRow {
  tanggal: Date;
  nama: string;
  kategori: string;
  sumberAkun: string;
  mataUang: string;
  project: string | null;
  nominal: number;
  catatan: string | null;
}

export interface AsetRow {
  namaAset: string;
  kode: string | null;
  spesifikasi: string | null;
  lokasi: string | null;
  hargaBeli: number;
  keterangan: string | null;
  tahunPembelian: Date | null;
  umurEkonomisThn: number | null;
  nilaiResidu: number | null;
  imageUrl: string | null;
}

export interface PindahAkunRow {
  tanggal: Date;
  dariAkun: string;
  mataUangAsal: string;
  keAkun: string;
  mataUangTujuan: string;
  nominal: number;
  catatan: string | null;
}

export interface LiabilitasRow {
  tanggal: Date;
  nama: string;
  kategori: string;
  pihakPemberi: string | null;
  jatuhTempo: Date | null;
  nominal: number;
  terbayar: number;
  sisa: number;
  mataUang: string;
  status: "LUNAS" | "BELUM_LUNAS" | "SEBAGIAN";
  catatan: string | null;
}

// ─── Helpers ─────────────────────────────────────────────

function parseExcelDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === "number") {
    // Excel serial date number → konvert ke Date nyata
    const info = XLSX.SSF.parse_date_code(value);
    if (info) return new Date(Date.UTC(info.y, info.m - 1, info.d));
    return new Date(0);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    // Coba format DD/MM/YYYY atau D/M/YYYY
    const parts = trimmed.split("/");
    if (parts.length === 3) {
      const [a, b, c] = parts;
      const day = parseInt(a, 10);
      const month = parseInt(b, 10);
      const year = parseInt(c, 10);
      if (year > 1000 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return new Date(Date.UTC(year, month - 1, day));
      }
    }
    // Coba format YYYY-MM-DD
    const isoParts = trimmed.split("-");
    if (isoParts.length === 3) {
      const [y, m, d] = isoParts;
      const year = parseInt(y, 10);
      const month = parseInt(m, 10);
      const day = parseInt(d, 10);
      if (year > 1000 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return new Date(Date.UTC(year, month - 1, day));
      }
    }
    return new Date(trimmed);
  }
  return new Date();
}

function parseExcelDateSerial(value: unknown): Date {
  if (typeof value === "number") {
    const info = XLSX.SSF.parse_date_code(value);
    if (info) return new Date(Date.UTC(info.y, info.m - 1, info.d));
  }
  return parseExcelDate(value);
}

function mapStatus(raw: string): "LUNAS" | "BELUM_LUNAS" | "SEBAGIAN" {
  const s = raw?.toString().trim().toLowerCase();
  if (s === "lunas") return "LUNAS";
  if (s === "sebagian") return "SEBAGIAN";
  return "BELUM_LUNAS";
}

function str(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  return String(v).trim();
}

function num(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    // Strip currency symbols dan spasi (Rp, $, €, £, ¥, ₹, dll)
    let s = v.replace(/[Rp$€£¥₹\s]/g, "").trim();
    if (!s) return 0;

    const dots   = (s.match(/\./g)  || []).length;
    const commas = (s.match(/,/g)   || []).length;

    if (dots > 1) {
      // Format IDR: "1.000.000" → strip semua titik
      s = s.replace(/\./g, "");
    } else if (dots === 1 && commas > 0) {
      const lastComma = s.lastIndexOf(",");
      const lastDot   = s.lastIndexOf(".");
      if (lastDot > lastComma) {
        // Format US: "1,234.56" → strip koma
        s = s.replace(/,/g, "");
      } else {
        // Format EU: "1.234,56" → strip titik, ganti koma jadi titik
        s = s.replace(/\./g, "").replace(",", ".");
      }
    } else if (commas === 1 && dots === 0) {
      const afterComma = s.split(",")[1] ?? "";
      // Kalau setelah koma <= 2 digit → desimal ("1234,56")
      // Kalau > 2 digit → separator ribuan ("1,234" atau "1,000")
      s = afterComma.length <= 2
        ? s.replace(",", ".")
        : s.replace(/,/g, "");
    } else {
      // Hanya strip koma jika ada tanpa titik
      s = s.replace(/,/g, "");
    }

    return parseFloat(s) || 0;
  }
  return 0;
}

// ─── Parsers ─────────────────────────────────────────────

/** Baris dianggap kosong bila semua selnya kosong/whitespace. */
function isBlankRow(row: Record<string, unknown>): boolean {
  return Object.values(row).every(
    (v) => v === null || v === undefined || String(v).trim() === ""
  );
}

/**
 * Ambil baris data dari sheet pertama.
 * Baris dilewati bila kosong total, atau bila semua kolom kunci (mis. Tanggal/Nama/Nominal)
 * kosong — misalnya baris sisa di bawah tabel yang kolom "Mata Uang"-nya terisi otomatis.
 * Nomor baris = nomor baris di Excel.
 */
function readRows(
  buffer: Buffer,
  keyColumns: string[]
): { row: Record<string, unknown>; excelRow: number }[] {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: false, raw: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });
  const empty = (v: unknown) => v === null || v === undefined || String(v).trim() === "";
  // Baris rekap di bawah tabel, mis. "TOTAL", "Sub Total", "Grand Total", "Jumlah"
  const SUMMARY = /^\s*(grand\s*)?(sub\s*)?(total|jumlah)\s*:?\s*$/i;
  const isSummaryRow = (row: Record<string, unknown>) =>
    keyColumns.some((k) => typeof row[k] === "string" && SUMMARY.test(row[k] as string));
  return rows
    .map((row, i) => ({ row, excelRow: i + 2 })) // +2: header di baris 1
    .filter(
      ({ row }) =>
        !isBlankRow(row) &&
        !keyColumns.every((k) => empty(row[k])) &&
        !isSummaryRow(row)
    );
}

function validDate(d: Date, raw: unknown, excelRow: number, col: string): Date {
  if (isNaN(d.getTime())) {
    throw new Error(
      `Baris ${excelRow}: kolom "${col}" tidak valid (${JSON.stringify(raw)}). Gunakan format DD/MM/YYYY.`
    );
  }
  return d;
}

export function parsePemasukan(buffer: Buffer): PemasukanRow[] {
  return readRows(buffer, ["Tanggal", "Keterangan", "Total"]).map(({ row, excelRow }) => ({
    tanggal: validDate(parseExcelDate(row["Tanggal"]), row["Tanggal"], excelRow, "Tanggal"),
    keterangan: String(row["Keterangan"] ?? "").trim(),
    liniBisnis: String(row["Lini Bisnis"] ?? "").trim(),
    akunTujuan: String(row["Akun Tujuan"] ?? "").trim(),
    mataUang: String(row["Mata Uang"] || "IDR").trim(),
    project: str(row["Project"]),
    total: num(row["Total"]),
    diterima: num(row["Diterima"]),
    sisa: num(row["Sisa"]),
    status: mapStatus(String(row["Status"] ?? "")),
    jumlahPembayaran: num(row["Jumlah Pembayaran"]) || 1,
    catatan: str(row["Catatan"]),
  }));
}

export function parsePengeluaran(buffer: Buffer): PengeluaranRow[] {
  return readRows(buffer, ["Tanggal", "Nama", "Nominal"]).map(({ row, excelRow }) => ({
    tanggal: validDate(parseExcelDate(row["Tanggal"]), row["Tanggal"], excelRow, "Tanggal"),
    nama: String(row["Nama"] ?? "").trim(),
    kategori: String(row["Kategori"] ?? "").trim(),
    sumberAkun: String(row["Sumber Akun"] ?? "").trim(),
    mataUang: String(row["Mata Uang"] || "IDR").trim(),
    project: str(row["Project"]),
    nominal: num(row["Nominal"]),
    catatan: str(row["Catatan"]),
  }));
}

export function parseAset(buffer: Buffer): AsetRow[] {
  return readRows(buffer, ["Nama Aset", "Harga Beli"]).map(({ row, excelRow }) => {
    const rawTgl = row["Tahun Pembelian"];
    const hasTgl = rawTgl !== null && rawTgl !== undefined && String(rawTgl).trim() !== "";
    const tahunPembelian = hasTgl
      ? validDate(
          parseExcelDateSerial(rawTgl),
          rawTgl,
          excelRow,
          "Tahun Pembelian"
        )
      : null;

    const rawUmur = row["Umur Ekonomis (Tahun)"];
    const hasUmur = rawUmur !== null && rawUmur !== undefined && String(rawUmur).trim() !== "";
    const umurEkonomisThn = hasUmur ? num(rawUmur) : null;

    const rawResidu = row["Nilai Residu"];
    const hasResidu = rawResidu !== null && rawResidu !== undefined && String(rawResidu).trim() !== "";
    const nilaiResidu = hasResidu ? num(rawResidu) : null;

    return {
      namaAset: String(row["Nama Aset"] ?? "").trim(),
      kode: str(row["Kode"]),
      spesifikasi: str(row["Spesifikasi"]),
      lokasi: str(row["Lokasi"]),
      hargaBeli: num(row["Harga Beli"]),
      keterangan: str(row["Keterangan"]),
      tahunPembelian,
      umurEkonomisThn,
      nilaiResidu,
      imageUrl: str(row["Image URL"]),
    };
  });
}

export function parsePindahAkun(buffer: Buffer): PindahAkunRow[] {
  return readRows(buffer, ["Tanggal", "Dari Akun", "Ke Akun", "Nominal"]).map(
    ({ row, excelRow }) => ({
      tanggal: validDate(
        parseExcelDate(row["Tanggal"]),
        row["Tanggal"],
        excelRow,
        "Tanggal"
      ),
      dariAkun: String(row["Dari Akun"] ?? "").trim(),
      mataUangAsal: String(row["Mata Uang Asal"] || "IDR").trim(),
      keAkun: String(row["Ke Akun"] ?? "").trim(),
      mataUangTujuan: String(row["Mata Uang Tujuan"] || "IDR").trim(),
      nominal: num(row["Nominal"]),
      catatan: str(row["Catatan"]),
    })
  );
}

function mapLiabilitasStatus(
  rawStatus: unknown,
  terbayar: number,
  sisa: number
): "LUNAS" | "BELUM_LUNAS" | "SEBAGIAN" {
  const s = String(rawStatus ?? "").trim().toLowerCase();
  if (s === "lunas" || sisa <= 0) return "LUNAS";
  if (s === "sebagian") return "SEBAGIAN";
  if (s === "belum lunas" || s === "belum_lunas") return "BELUM_LUNAS";
  return terbayar > 0 ? "SEBAGIAN" : "BELUM_LUNAS";
}

export function parseLiabilitas(buffer: Buffer): LiabilitasRow[] {
  return readRows(buffer, ["Tanggal", "Nama", "Nominal"]).map(
    ({ row, excelRow }) => {
      const nominal = num(row["Nominal"]);
      const terbayar = num(row["Terbayar"]);
      const hasSisa =
        row["Sisa"] !== null &&
        row["Sisa"] !== undefined &&
        String(row["Sisa"]).trim() !== "";
      const sisa = hasSisa ? num(row["Sisa"]) : Math.max(0, nominal - terbayar);

      const rawJatuhTempo = row["Jatuh Tempo"] || row["Tanggal Jatuh Tempo"];
      const hasJatuhTempo =
        rawJatuhTempo !== null &&
        rawJatuhTempo !== undefined &&
        String(rawJatuhTempo).trim() !== "";
      const jatuhTempo = hasJatuhTempo
        ? validDate(
            parseExcelDateSerial(rawJatuhTempo),
            rawJatuhTempo,
            excelRow,
            "Jatuh Tempo"
          )
        : null;

      const pihakPemberi = str(
        row["Pihak Pemberi"] || row["Kreditor"] || row["Pemberi Pinjaman"]
      );

      return {
        tanggal: validDate(
          parseExcelDate(row["Tanggal"]),
          row["Tanggal"],
          excelRow,
          "Tanggal"
        ),
        nama: String(row["Nama"] ?? "").trim(),
        kategori: String(row["Kategori"] || "Hutang Usaha").trim(),
        pihakPemberi,
        jatuhTempo,
        nominal,
        terbayar,
        sisa,
        mataUang: String(row["Mata Uang"] || "IDR").trim(),
        status: mapLiabilitasStatus(row["Status"], terbayar, sisa),
        catatan: str(row["Catatan"]),
      };
    }
  );
}



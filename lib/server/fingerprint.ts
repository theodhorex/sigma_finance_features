import { createHash } from "node:crypto";
import { isoDate } from "./dates";

function norm(s: string | null | undefined): string {
  return (s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Hash tanggal + nominal + keterangan + akun. Deterministik. */
export function computeFingerprint(input: {
  tanggal: Date;
  nominal: number;
  keterangan: string | null | undefined;
  akun: string | null | undefined;
}): string {
  const raw = [isoDate(input.tanggal), input.nominal.toFixed(2), norm(input.keterangan), norm(input.akun)].join("|");
  return createHash("sha256").update(raw).digest("hex");
}

/**
 * Beri fingerprint pada sekumpulan baris. Baris yang persis sama (mis. dua belanja identik di hari yang sama
 * dalam satu file) tetap sah, sehingga kemunculan ke-n (n>=2) diberi akhiran "#n". Kemunculan pertama
 * memakai hash polos -> upload ulang file yang sama menghasilkan fingerprint yang sama persis.
 */
export function assignFingerprints<T>(
  rows: T[],
  pick: (row: T) => { tanggal: Date; nominal: number; keterangan: string | null | undefined; akun: string | null | undefined },
): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const base = computeFingerprint(pick(r));
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : createHash("sha256").update(`${base}#${n}`).digest("hex");
  });
}

/** Kunci acuan baris Liabilitas: SHA-256 dari nama | kategori | pihakPemberi | noReferensi (dinormalisasi). */
export function kunciAcuanLiabilitas(input: {
  nama: string;
  kategori: string;
  pihakPemberi: string | null | undefined;
  noReferensi: string | null | undefined;
}): string {
  const raw = [input.nama, input.kategori, input.pihakPemberi, input.noReferensi].map(norm).join("|");
  return createHash("sha256").update(raw).digest("hex");
}

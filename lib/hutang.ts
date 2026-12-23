// Pengenalan transaksi hutang dari kata kunci (Pengaturan > Kata Kunci) dan pembantu tampilan menu Hutang.
// PINJAMAN dicocokkan ke uraian pemasukan, PEMBAYARAN ke uraian pengeluaran. Kata terpanjang yang cocok menang.

export type JenisHutangKode = "PINJAMAN" | "PEMBAYARAN";
export type KataHutang = { kata: string; jenis: JenisHutangKode; lini?: string };

/** Kata kunci tanpa lini berlaku di semua lini; selain itu hanya di lini yang disebut. */
export const berlakuDiLini = (lini: string | null | undefined, companyId: string | null | undefined) => !lini || (!!companyId && lini.split(",").includes(companyId));

/**
 * Pemasukan yang uraiannya menyebut pengembalian/pelunasan/pembayaran adalah orang lain yang membayar KITA (piutang), bukan pinjaman baru:
 * tidak dianggap pinjaman meskipun memuat kata "pinjaman".
 */
const PENANDA_PELUNASAN = /(pengembalian|pelunasan|pembayaran|bayar|cicil|angsur|refund)/;

/** Kata kunci hutang yang cocok dengan uraian (huruf kecil). arah MASUK memakai PINJAMAN, KELUAR memakai PEMBAYARAN. */
export function cariHutang(daftar: KataHutang[], arah: "MASUK" | "KELUAR", uraian: string): KataHutang | null {
  const u = uraian.trim().toLowerCase();
  const jenis: JenisHutangKode = arah === "MASUK" ? "PINJAMAN" : "PEMBAYARAN";
  if (jenis === "PINJAMAN" && PENANDA_PELUNASAN.test(u)) return null;
  let terbaik: KataHutang | null = null;
  for (const k of daftar) if (k.jenis === jenis && k.kata && u.includes(k.kata) && (!terbaik || k.kata.length > terbaik.kata.length)) terbaik = k;
  return terbaik;
}

/** Nama pihak (kreditur) dari uraian: buang kata kunci dan kata sambung di depannya. "Pendapatan Hutang: Pak Budi" -> "Pak Budi". */
export function pihakDariUraian(uraian: string, kata: string | null): string {
  let s = uraian.trim();
  if (kata) {
    const i = s.toLowerCase().indexOf(kata.toLowerCase());
    if (i >= 0) s = `${s.slice(0, i)} ${s.slice(i + kata.length)}`;
  }
  s = s.replace(/\s+/g, " ").replace(/^[\s:;,.\-–—]+|[\s:;,.\-–—]+$/g, "").replace(/^(dari|ke|kepada|untuk|oleh|pada)\s+/i, "").trim();
  return s || "(tanpa nama)";
}

// Hak akses per peran. Aturan bawaan: PENCATAT hanya boleh mengubah hal yang terdaftar di sini; selebihnya khusus ADMIN.
export type PeranPengguna = "ADMIN" | "PENCATAT";
export const LABEL_PERAN: Record<PeranPengguna, string> = { ADMIN: "Admin", PENCATAT: "Pencatat" };

const PENCATAT_BOLEH = [
  /^\/api\/import(\/|$)/,
  /^\/api\/pengaturan\/alias(\/|$)/,
  /^\/api\/transaksi\//,
  /^\/api\/company\/terapkan$/,
  /^\/api\/jurnal-umum(\/|$)/,
  /^\/api\/faktur(\/|$)/,
  /^\/api\/aset(\/|$)/,
  /^\/api\/hutang(\/|$)/,
  /^\/api\/kas-bank(\/|$)/,
  /^\/api\/persediaan(\/|$)/,
  /^\/api\/proyek(\/|$)/,
  /^\/api\/catatan\//,
  /^\/api\/periode\/hitung$/,
  /^\/api\/laporan\/generate$/,
  /^\/api\/auth\//,
];

/** Bolehkah `peran` melakukan `metode` pada `jalur`? Membaca (GET/HEAD) boleh, kecuali cadangan dan daftar pengguna. */
export function boleh(peran: PeranPengguna, metode: string, jalur: string): boolean {
  if (peran === "ADMIN") return true;
  if (/^\/api\/(cadangan|pengguna)(\/|$)/.test(jalur)) return false;
  if (metode === "GET" || metode === "HEAD") return true;
  return PENCATAT_BOLEH.some((r) => r.test(jalur));
}

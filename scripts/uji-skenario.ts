// Skenario perusahaan contoh dari database KOSONG, seluruhnya lewat web (HTTP). Server harus menyala
// dengan database berakhiran _uji yang baru dimigrasi:  UJI_URL=http://127.0.0.1:3003 pnpm uji
const URL_ = process.env.UJI_URL ?? "http://127.0.0.1:3003";
let gagal = 0;
const cek = (nama: string, ok: boolean, info: unknown = "") => { if (!ok) gagal++; console.log(`${ok ? "ok  " : "GAGAL"} ${nama}${ok ? "" : ` -> ${typeof info === "string" ? info.slice(0, 600) : JSON.stringify(info)}`}`); };

function klien() {
  let cookie = "";
  const panggil = async (metode: string, jalur: string, isi?: unknown, tambahan: Record<string, string> = {}) => {
    const form = isi instanceof FormData;
    const res = await fetch(URL_ + jalur, {
      method: metode, redirect: "manual",
      headers: { ...(cookie ? { cookie } : {}), ...(isi && !form ? { "Content-Type": "application/json" } : {}), ...(metode === "GET" ? {} : { origin: URL_ }), ...tambahan },
      body: form ? isi : isi ? JSON.stringify(isi) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const buf = Buffer.from(await res.arrayBuffer());
    let json: Record<string, unknown> = {};
    try { json = JSON.parse(buf.toString("utf8")); } catch { /* bukan JSON */ }
    return { status: res.status, json, teks: buf.toString("utf8"), buf, lokasi: res.headers.get("location") ?? "" };
  };
  return panggil;
}

const csv = (baris: string[][]) => new Blob([baris.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
const unggah = (blob: Blob, nama: string, peta?: object) => { const f = new FormData(); f.append("file", blob, nama); if (peta) f.append("peta", JSON.stringify(peta)); return f; };

async function main() {
  const admin = klien(), tamu = klien(), catat = klien();
  let r = await tamu("GET", "/");
  cek("tanpa masuk: halaman dialihkan ke /masuk", r.status === 307 && r.lokasi.includes("/masuk"), `${r.status} ${r.lokasi}`);
  r = await tamu("POST", "/api/pasang", {});
  cek("tanpa masuk: API ditolak 401", r.status === 401, r.status);
  r = await tamu("GET", "/masuk");
  cek("halaman admin pertama", r.status === 200 && r.teks.includes("Buat admin pertama"), r.status);
  r = await admin("POST", "/api/auth/pertama", { username: "bos", nama: "Admin Contoh", sandi: "rahasia-uji-123" });
  cek("buat admin pertama", r.status === 200, r.json);
  r = await tamu("POST", "/api/auth/pertama", { username: "lain", sandi: "rahasia-uji-123" });
  cek("admin pertama kedua kali ditolak", r.status === 409, r.status);
  r = await admin("GET", "/");
  cek("beranda database kosong tampil", r.status === 200 && r.teks.includes("/pasang"), r.status);
  r = await admin("GET", "/pasang");
  cek("halaman pasang tampil", r.status === 200 && r.teks.includes("Perusahaan dan lini bisnis"), r.status);
  r = await admin("POST", "/api/pasang", {
    namaPerusahaan: "CV Contoh Sejahtera", alamat: "Jl. Contoh 1", kontak: "0800-000", kota: "Bandung", direkturNama: "Dira", direkturJabatan: "Direktur",
    penyusunNama: "Susan", penyusunJabatan: "Keuangan", rekening: "Bank Utama",
    lini: [{ kode: "KUE", nama: "Dapur Kue" }, { kode: "KOPI", nama: "Kedai Kopi" }, { kode: "KLS", nama: "Kelas Memasak" }],
  });
  cek("pasang awal dengan tiga lini", r.status === 200, r.json);

  r = await admin("POST", "/api/pengaturan/company", { kode: "SEWA", nama: "Sewa Alat" });
  cek("tambah lini keempat", r.status === 200, r.json);
  r = await admin("POST", "/api/pengaturan/rekening", { nama: "Bank Kopi", milik: "kopi" });
  cek("rekening milik lini lain", r.status === 200, r.json);
  r = await admin("POST", "/api/pengaturan/saldo-company", { companyId: "kue", akunKode: "1-1200", saldo: "10000000", bulan: "2026-01" });
  cek("saldo awal lini utama", r.status === 200, r.json);

  r = await admin("POST", "/api/alokasi", { nama: "Bersama 50-30-20", dasar: "PERSEN", porsi: [{ companyId: "kue", persen: 50 }, { companyId: "kopi", persen: 30 }, { companyId: "kls", persen: 20 }] });
  cek("buat aturan alokasi", r.status === 200, r.json);
  const aturan = (await admin("GET", "/api/alokasi")).json as unknown as { id: string }[];
  r = await admin("POST", "/api/pengaturan/sewa", { nama: "Ruko", mulai: "2026-01", bulan: 12, total: "12000000", companyId: "kue", aturanId: aturan[0]?.id, akunBayar: "1-1200" });
  cek("kontrak sewa dibagi", r.status === 200, r.json);
  r = await admin("POST", "/api/alokasi/pratinjau", { nama: "x", dasar: "PERSEN", porsi: [{ companyId: "kue", persen: 33.33 }, { companyId: "kopi", persen: 66.67 }], bulan: "2026-01", nominal: "100" });
  cek("pratinjau alokasi: total tetap", r.status === 200 && r.json.selisih === 0, r.json);

  r = await admin("POST", "/api/pengguna", { username: "catat", nama: "Pencatat", sandi: "rahasia-uji-456", peran: "PENCATAT" });
  cek("tambah pencatat", r.status === 200, r.json);
  r = await catat("POST", "/api/auth/masuk", { username: "catat", sandi: "salah-sekali" });
  cek("sandi salah ditolak", r.status === 401, r.status);
  r = await catat("POST", "/api/auth/masuk", { username: "catat", sandi: "rahasia-uji-456" });
  cek("pencatat masuk", r.status === 200, r.json);

  // templat sistem (CSV berjudul kolom templat)
  r = await catat("POST", "/api/import", unggah(csv([
    ["Tanggal", "Jenis", "Keterangan", "Kategori", "Rekening", "Nominal"],
    ["2026-01-05", "Masuk", "Penjualan kue", "Penjualan", "Bank Utama", "5000000"],
    ["2026-01-06", "Masuk", "Penjualan kopi", "Penjualan", "Bank Kopi", "3000000"],
    ["2026-01-10", "Keluar", "Bayar listrik", "Listrik dan Internet", "Bank Utama", "400000"],
    ["2026-01-11", "Keluar", "Gaji barista", "Gaji", "Bank Kopi", "1000000"],
    ["tanggal rusak", "Keluar", "x", "Gaji", "Bank Kopi", "1"],
  ]), "januari.csv"));
  cek("pencatat mengimpor templat (1 baris rusak ditolak)", r.status === 200 && r.json.tersimpan === 4 && r.json.ditolak === 1, r.json);

  // berkas dengan kolom sendiri -> diminta memetakan, lalu diingat
  const asing = csv([["Waktu Bayar", "Berita", "Mutasi"], ["12/01/2026", "Setoran tunai kelas", "750000"], ["13/01/2026", "Beli bahan", "-250000"]]);
  r = await catat("POST", "/api/import", unggah(asing, "mutasi.csv"));
  cek("kolom asing: diminta pemetaan", r.status === 200 && r.json.perluPemetaan === true, r.json);
  r = await catat("POST", "/api/import", unggah(asing, "mutasi.csv", { tanggal: "Waktu Bayar", keterangan: "Berita", nominal: "Mutasi", rekening: "Berita" }));
  cek("impor dengan pemetaan", r.status === 200 && r.json.tersimpan === 2, r.json);
  r = await catat("POST", "/api/import", unggah(asing, "mutasi.csv"));
  cek("berkas sama ditolak", r.status === 409, r.status);
  const riwayat = (await catat("GET", "/api/import")).json as unknown as { id: string; namaFile: string }[];
  for (const b of riwayat.filter((x) => x.namaFile === "mutasi.csv")) await catat("DELETE", `/api/import?id=${b.id}`);
  cek("batch contoh pemetaan dihapus", ((await catat("GET", "/api/import")).json as unknown as unknown[]).length === riwayat.length - 2, "");

  r = await catat("POST", "/api/transaksi/manual", { jenis: "Keluar", tanggal: "2026-01-20", keterangan: "Beli perlengkapan", kategori: "Perlengkapan", rekening: "Bank Utama", nominal: "150000" });
  cek("ketik manual", r.status === 200, r.json);

  await admin("POST", "/api/pengaturan/rekening", { nama: "Bank Sewa", milik: "sewa" });
  r = await catat("POST", "/api/transaksi/manual", { jenis: "Keluar", tanggal: "2026-01-21", keterangan: "Upah bongkar alat", kategori: "Gaji", rekening: "Bank Sewa", nominal: "200000" });
  cek("pengeluaran lini keempat", r.status === 200, r.json);

  r = await catat("POST", "/api/periode/hitung", { bulan: "2026-01" });
  cek("Sinkron Januari", r.status === 200, r.json);
  r = await catat("POST", "/api/periode/kunci", { bulan: "2026-01", aksi: "kunci", company: "kue" });
  cek("pencatat tidak boleh mengunci", r.status === 403, r.status);
  r = await catat("POST", "/api/pengaturan/akun", { kode: "9-9999", nama: "x", kelompok: "BEBAN", normalBalance: "DEBIT" });
  cek("pencatat tidak boleh ubah bagan akun", r.status === 403, r.status);
  r = await catat("GET", "/api/cadangan");
  cek("pencatat tidak boleh unduh cadangan", r.status === 403, r.status);
  r = await admin("POST", "/api/periode/hitung", { bulan: "2026-01" }, { origin: "http://situs-lain.example" });
  cek("permintaan dari situs lain ditolak", r.status === 403, r.status);

  for (const j of ["/", "/?company=all", "/?company=kopi", "/jurnal-umum?bulan=2026-01&company=all", "/kas-bank", "/aset", "/hutang", "/faktur", "/piutang", "/persediaan", "/ekuitas",
    "/ringkasan/aset", "/ringkasan/liabilitas", "/ringkasan/ekuitas", "/arsip", "/rincian-alokasi?bulan=2026-01", "/cetak/laporan?bulan=2026-01&company=all",
    ...["impor", "templat", "alias", "laporan", "company", "pengguna", "akun", "peran", "saldo-company", "kamus", "kata-kunci", "alokasi", "aset", "tutup-buku", "cadangan"].map((b) => `/pengaturan?bagian=${b}`)]) {
    const h = await admin("GET", j);
    const nama = /PT Contoh|CONTOH|SIGMA|Robotics/.exec(h.teks.replace(/\/_next\/[^"]*/g, ""))?.[0];
    cek(`halaman ${j}`, h.status === 200 && !h.teks.includes("Application error") && !h.teks.includes('data-dgst') && !nama, `${h.status} ${nama ? `memuat "${nama}"` : ""}`);
  }

  for (const company of ["all", "kue", "kopi"]) {
    for (const [jenis, format] of [["LAPORAN_KEUANGAN", "pdf"], ["LAPORAN_KEUANGAN", "xlsx"], ["BUKU_BESAR", "csv"]]) {
      r = await catat("POST", "/api/laporan/generate", { jenis, format, bulan: "2026-01", company });
      cek(`generate ${jenis} ${format} ${company}`, r.status === 200, r.json);
    }
  }
  r = await catat("POST", "/api/laporan/generate", { jenis: "LABA_RUGI_LINI", format: "csv", bulan: "2026-01", company: "all" });
  cek("generate Laba Rugi per Lini", r.status === 200, r.json);
  const seg = (await catat("GET", `/api/arsip/${r.json.id}`)).teks.replace(/\r/g, "");
  for (const harap of [
    "Pendapatan milik sendiri,5000000,3000000,0,0,8000000", "Beban milik sendiri,550000,1000000,0,200000,1750000",
    "Beban dari alokasi,500000,300000,200000,0,1000000", "Laba (rugi) bersih,3950000,1700000,-200000,-200000,5250000",
  ]) cek(`angka per lini: ${harap.split(",")[0]}`, seg.includes(harap), seg);
  for (const company of ["all", "kue", "kopi", "kls", "sewa"]) {
    r = await catat("POST", "/api/laporan/generate", { jenis: "LAPORAN_KEUANGAN", format: "json", bulan: "2026-01", company });
    const dok = JSON.parse((await catat("GET", `/api/arsip/${r.json.id}`)).teks) as { dokumen: { sheet: string; blok: { baris?: { nilai: (string | number)[] }[] }[] }[] };
    const baris = dok.dokumen.find((d) => d.sheet === "Neraca")!.blok[0].baris!;
    const nilai = (label: string) => baris.find((b) => b.nilai[0] === label)!.nilai[2] as number;
    cek(`neraca seimbang ${company}`, Math.abs(nilai("TOTAL ASET") - nilai("TOTAL LIABILITAS DAN EKUITAS")) < 0.01, [nilai("TOTAL ASET"), nilai("TOTAL LIABILITAS DAN EKUITAS")]);
  }

  // tutup buku: semua bulan 2026 harus terkunci dulu
  r = await admin("POST", "/api/tutup-buku", { company: "kue", tahun: 2026, aksi: "tutup" });
  cek("tutup buku ditolak sebelum semua bulan dikunci", r.status === 409, r.json);
  let kunciOk = true;
  for (let b = 1; b <= 12; b++) {
    const bulan = `2026-${String(b).padStart(2, "0")}`;
    const h = await admin("POST", "/api/periode/kunci", { bulan, aksi: "kunci", company: "kue" });
    if (h.status !== 200) { kunciOk = false; console.log(bulan, h.json); break; }
  }
  cek("kunci 12 bulan lini utama", kunciOk);
  r = await admin("POST", "/api/tutup-buku", { company: "kue", tahun: 2026, aksi: "tutup" });
  cek("tutup buku", r.status === 200, r.json);
  r = await admin("POST", "/api/periode/kunci", { bulan: "2026-03", aksi: "buka", company: "kue" });
  cek("buka kunci tahun tertutup ditolak", r.status === 409, r.json);
  r = await catat("POST", "/api/transaksi/manual", { jenis: "Keluar", tanggal: "2026-01-25", keterangan: "terlambat", rekening: "Bank Utama", nominal: "1" });
  cek("ketik manual di bulan terkunci ditolak", r.status === 409, r.json);
  r = await admin("POST", "/api/laporan/generate", { jenis: "TAHUNAN", format: "pdf", bulan: "2026", company: "all" });
  cek("Laporan Tahunan", r.status === 200, r.json);
  r = await admin("GET", "/?company=kue&bulan=2026-12");
  cek("Desember sesudah tutup buku tampil", r.status === 200, r.status);

  // cadangkan lalu pulihkan
  const cad = await admin("GET", "/api/cadangan");
  cek("unduh cadangan", cad.status === 200 && cad.buf.length > 1000, cad.status);
  await admin("POST", "/api/tutup-buku", { company: "kue", tahun: 2026, aksi: "batal" });
  await admin("POST", "/api/pengaturan/company", { kode: "TMB", nama: "Lini Tambahan" });
  const f = new FormData(); f.append("file", new Blob([new Uint8Array(cad.buf)]), "c.json.gz");
  r = await admin("POST", "/api/cadangan", f);
  cek("pulihkan", r.status === 200, r.json);
  r = await admin("GET", "/api/auth/saya");
  cek("sesi berakhir setelah pulihkan", r.status === 401, r.status);
  await admin("POST", "/api/auth/masuk", { username: "bos", sandi: "rahasia-uji-123" });
  r = await admin("GET", "/pengaturan?bagian=company");
  cek("data kembali: lini tambahan hilang", r.status === 200 && !r.teks.includes("Lini Tambahan"), r.status);
  r = await admin("POST", "/api/periode/kunci", { bulan: "2026-03", aksi: "buka", company: "kue" });
  cek("data kembali: tahun tertutup lagi", r.status === 409, r.json);

  console.log(gagal ? `\nGAGAL: ${gagal}` : "\nSEMUA LULUS");
  process.exitCode = gagal ? 1 : 0;
}
void main();

// Pemasangan awal dari web: bagan akun (paket data di folder paket/), lini bisnis, identitas, dan rekening pertama.
// Daftar periksa membaca keadaan database, sehingga tetap berguna setelah pemasangan.
import { prisma } from "@/lib/prisma";
import paket from "@/paket/bagan-umum.json";
import { buat } from "@/lib/pengaturan";
import { muatLini, pilihUtama } from "@/lib/company";
import { simpanPengaturanLaporan } from "@/lib/pengaturan-laporan";

export type Langkah = { judul: string; keterangan: string; href: string; selesai: boolean; wajib: boolean };

export async function daftarPeriksa(): Promise<{ siap: boolean; kosong: boolean; langkah: Langkah[] }> {
  const [akun, lini, identitas, rekening, saldo, kamus, pengguna, impor] = await Promise.all([
    prisma.akun.count(), muatLini(prisma), prisma.pengaturanLaporan.findMany(), prisma.rekening.count(),
    prisma.saldoAwalCompany.count(), prisma.kamusKategori.count(), prisma.pengguna.count(), prisma.transaksi.count(),
  ]);
  const utama = pilihUtama(lini);
  const adaIdentitas = !!utama && identitas.some((x) => x.id === utama.id && x.alamat && x.direkturNama);
  const p = (judul: string, keterangan: string, bagian: string, selesai: boolean, wajib = false): Langkah => ({ judul, keterangan, href: `/pengaturan?bagian=${bagian}`, selesai, wajib });
  return {
    siap: akun > 0 && !!utama,
    kosong: akun === 0 && !utama,
    langkah: [
      p("Bagan akun", "Daftar akun untuk jurnal.", "akun", akun > 0, true),
      p("Lini bisnis", "Minimal satu lini utama; lini lain boleh ditambah kapan saja.", "company", !!utama, true),
      p("Identitas dan penandatangan", "Nama, alamat, logo, dan tanda tangan untuk laporan.", "laporan", adaIdentitas),
      p("Rekening", "Nama rekening harus sama persis dengan yang ada di data transaksi.", "company", rekening > 0),
      p("Saldo awal", "Saldo pembuka tiap lini. Lewati bila usaha baru mulai dari nol.", "saldo-company", saldo > 0),
      p("Kategori", "Menentukan akun jurnal dari kategori transaksi.", "kamus", kamus > 0),
      p("Pengguna lain", "Tambahkan pencatat bila bukan Anda sendiri.", "pengguna", pengguna > 1),
      p("Masukkan transaksi", "Unggah berkas atau ketik manual, lalu klik Sinkron.", "impor", impor > 0),
    ],
  };
}

export type Hasil = { ok: true } | { ok: false; error: string; status: number };
const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });
const teks = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Hanya untuk database yang belum punya akun dan lini. */
export async function pasang(b: Record<string, unknown>): Promise<Hasil> {
  if (!(await daftarPeriksa()).kosong) return gagal("Pemasangan awal sudah dilakukan. Ubah lewat Pengaturan.", 409);
  const identitas = {
    namaPerusahaan: teks(b.namaPerusahaan), alamat: teks(b.alamat), kontak: teks(b.kontak), kota: teks(b.kota),
    direkturNama: teks(b.direkturNama), direkturJabatan: teks(b.direkturJabatan), penyusunNama: teks(b.penyusunNama), penyusunJabatan: teks(b.penyusunJabatan),
  };
  if (Object.values(identitas).some((v) => !v)) return gagal("Semua isian identitas wajib diisi.");
  const lini = (Array.isArray(b.lini) ? b.lini : []).map((x) => x as { kode?: string; nama?: string }).map((x) => ({ kode: teks(x.kode).toUpperCase(), nama: teks(x.nama) })).filter((x) => x.kode || x.nama);
  if (!lini.length) return gagal("Isi minimal satu lini bisnis.");
  if (lini.some((x) => !x.nama || x.nama.length > 60 || !/^[A-Z0-9]{2,10}$/.test(x.kode) || x.kode === "BELUM")) return gagal("Tiap lini butuh nama (maks. 60 huruf) dan kode 2-10 huruf/angka.");
  if (new Set(lini.map((x) => x.kode)).size !== lini.length || new Set(lini.map((x) => x.nama.toLowerCase())).size !== lini.length) return gagal("Kode dan nama lini tidak boleh kembar.");
  const rekening = teks(b.rekening);

  await prisma.$transaction(async (tx) => {
    // Akun yang sudah ada tidak diubah (mis. percobaan pemasangan sebelumnya berhenti di tengah).
    await tx.akun.createMany({ data: paket.akun.map((a) => ({ kode: a.kode, nama: a.nama, kelompok: a.kelompok as never, normalBalance: a.normal as never })), skipDuplicates: true });
    await tx.peranAkun.createMany({ data: Object.entries(paket.peran).map(([peran, akunKode]) => ({ companyId: "", peran, akunKode })), skipDuplicates: true });
    if ((await tx.kamusKategori.count()) === 0) {
      await tx.kamusKategori.createMany({
        // dicatat = false: transaksi mengikuti pemilik rekeningnya (lini utama tidak mengambil uang lini lain).
        data: paket.kamus.map((k) => ({ arah: k.arah as never, nama: k.nama, akunKode: k.akun, akunCompanyKode: k.akun, dicatat: false, kategoriAset: "kategoriAset" in k })),
      });
    }
  });
  for (const [i, l] of lini.entries()) {
    const h = await buat("company", { kode: l.kode, nama: l.nama, urut: i + 1, utama: i === 0 });
    if (!h.ok) return h;
  }
  const utamaId = lini[0].kode.toLowerCase();
  const kas = await buat("peran-akun", { peran: "KAS", companyId: utamaId, akunKode: paket.kasUtama });
  if (!kas.ok) return kas;
  const i = await simpanPengaturanLaporan(identitas, utamaId);
  if (!i.ok) return i;
  if (rekening) {
    const r = await buat("rekening", { nama: rekening, milik: utamaId, akunKode: paket.kasUtama });
    if (!r.ok) return r;
  }
  return { ok: true };
}

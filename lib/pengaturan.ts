// Ubah/tambah/hapus data pengaturan (bagan akun, rekening, kamus, kata kunci, ketetapan, alias proyek).
// Validasi ada di sini (server), bukan hanya di formulir. Perubahan TIDAK otomatis menghitung ulang jurnal:
// bulan terbuka mengikuti setelah "Hitung ulang", bulan terkunci tetap beku.
import { BULAN_PENCATATAN, rentang } from "@/lib/periode";
import { prisma } from "@/lib/prisma";
import { bacaPorsi } from "@/lib/company-engine";
import { daftarCompany, idUtama, liniAktif, liniTerkunci, muatLini, pilihUtama } from "@/lib/company";
import { adalahPeran, muatPeran } from "@/lib/peran";
import { pasangSaldoAwal } from "@/lib/jurnal";

export const TABEL = ["akun", "rekening", "kamus", "kata-kunci", "ketetapan", "alias", "hutang", "company", "rekening-company", "saldo-company", "kategori-aset", "saldo-dompet", "ketetapan-lini", "peran-akun", "sewa"] as const;
export type NamaTabel = (typeof TABEL)[number];
export const adalahTabel = (v: string): v is NamaTabel => (TABEL as readonly string[]).includes(v);

export const KELOMPOK = ["ASET", "LIABILITAS", "EKUITAS", "PENDAPATAN", "HPP", "BEBAN", "PENDAPATAN_LAIN"] as const;
export const SALDO_NORMAL = ["DEBIT", "KREDIT"] as const;
export const PEMILIK = ["UTAMA", "REKENING_LAIN", "AKUN_LAIN"] as const;
export const ARAH = ["MASUK", "KELUAR"] as const;
export const TINDAKAN = ["TIDAK_INPUT", "AKUN"] as const;
export const JENIS_HUTANG = ["PINJAMAN", "PEMBAYARAN"] as const;
export const MODE_REKENING = ["SATU", "BERSAMA"] as const;
export const METODE_SUSUT = ["GARIS_LURUS", "SALDO_MENURUN", "TANPA_SUSUT"] as const;
/** Ketetapan yang kini diatur di sub menu Pengaturan Aset (tetap tersimpan di tabel Ketetapan; mesin jurnal tidak berubah). */
export const KETETAPAN_ASET = ["batas_aset", "umur_bulan"] as const;

/** Kunci ketetapan yang dibaca mesin jurnal: boleh diubah nilainya, tidak boleh dihapus. */
/** Kolom "Alokasi" di Kamus (Tahap 69 Langkah 8): TIDAK = satu lini saja; YA = dibagi menurut porsi pendapatan; PERSENTASE = porsi tetap per lini. */
export const MODE_ALOKASI = ["TIDAK", "YA", "PERSENTASE"] as const;

export const KETETAPAN_DIPAKAI = ["konsep_dompet", "kurs_usd", "batas_aset", "dana_awal", "kas_tunai", "ppn_efektif", "umur_bulan", "kategori_refund", "kategori_retur", "kata_deposito", "kata_tidak_dicatat_semua_lini"];

export type Hasil = { ok: true } | { ok: false; error: string; status: number };
const gagal = (error: string, status = 400): Hasil => ({ ok: false, error, status });
type Data = Record<string, unknown>;
type Crud = {
  create(a: { data: Data }): Promise<unknown>;
  update(a: { where: Data; data: Data }): Promise<unknown>;
  delete(a: { where: Data }): Promise<unknown>;
};

/** "21.585.971,60" / "21585971.60" / "21585971,6" / "1.000" (=1000) -> angka. Titik dianggap desimal hanya bila diikuti 1-2 angka di akhir. */
export function angkaId(v: unknown): number {
  const t = String(v ?? "").trim().replace(/\s/g, "");
  if (!/^-?[\d.,]+$/.test(t)) return NaN;
  const desimal = t.match(/[.,](\d{1,2})$/);
  const bulat = (desimal ? t.slice(0, t.length - desimal[0].length) : t).replace(/[.,]/g, "");
  return Number(`${bulat}${desimal ? `.${desimal[1]}` : ""}`);
}
const teks = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const teksAtauNull = (v: unknown) => teks(v) || null;
const pilihan = <T extends string>(v: unknown, daftar: readonly T[]): T | null => (typeof v === "string" && (daftar as readonly string[]).includes(v) ? (v as T) : null);

async function akunAda(kode: string | null): Promise<string | null> {
  if (!kode) return null;
  return (await prisma.akun.findUnique({ where: { kode }, select: { kode: true } })) ? null : `Akun ${kode} tidak ada di bagan akun.`;
}

/** Isian "lini" kata kunci: id company dipisah koma; tidak dikirim = tidak diubah. */
async function liniSah(v: unknown): Promise<{ lini?: string } | { error: string }> {
  if (typeof v !== "string") return {};
  const lini = [...new Set(v.split(",").map((x) => x.trim()).filter(Boolean))];
  const sah = new Set((await liniAktif()).map((c) => c.id));
  const asing = lini.find((x) => !sah.has(x));
  return asing ? { error: `Lini "${asing}" tidak dikenal.` } : { lini: lini.join(",") };
}

const delegasi = (t: NamaTabel): Crud => ({
  akun: prisma.akun, rekening: prisma.rekening, kamus: prisma.kamusKategori,
  "kata-kunci": prisma.aturanPengecualian, ketetapan: prisma.ketetapan, alias: prisma.aliasProyek, hutang: prisma.kataKunciHutang,
  company: prisma.company, "peran-akun": prisma.peranAkun, sewa: prisma.sewa, "rekening-company": prisma.rekening, "saldo-company": prisma.saldoAwalCompany, "kategori-aset": prisma.kategoriAset, "saldo-dompet": prisma.saldoAwalDompet, "ketetapan-lini": prisma.ketetapanLini,
}[t] as unknown as Crud);
const kunciUtama = (t: NamaTabel) => (t === "ketetapan" ? "kunci" : "id");

/** Memeriksa isian dan menghasilkan data siap simpan. `lama` ada saat mengubah. */
async function periksa(t: NamaTabel, b: Data, id: string | null): Promise<{ data: Data } | { error: string }> {
  switch (t) {
    case "company": {
      const lama = id ? await prisma.company.findUnique({ where: { id } }) : null;
      if (id && (!lama || lama.teknis)) return { error: "Lini tidak ditemukan." };
      const nama = teks(b.nama), urut = Number(b.urut || 0);
      if (!nama || nama.length > 60) return { error: "Nama lini wajib diisi (maksimal 60 huruf)." };
      const semua = await prisma.company.findMany();
      if (semua.some((c) => c.id !== id && c.nama.toLowerCase() === nama.toLowerCase())) return { error: "Sudah ada lini bernama itu." };
      const kode = (lama?.kode ?? teks(b.kode)).toUpperCase();
      if (!/^[A-Z0-9]{2,10}$/.test(kode)) return { error: "Kode lini: 2 sampai 10 huruf/angka (dipakai pada nomor jurnal, mis. TKO)." };
      if (!id && semua.some((c) => c.kode.toUpperCase() === kode || c.id === kode.toLowerCase())) return { error: `Kode ${kode} sudah dipakai.` };
      const urutBaru = Number.isInteger(urut) && urut >= 1 && urut <= 98 ? urut : Math.max(0, ...semua.filter((c) => !c.teknis).map((c) => c.urut)) + 1;
      const adaUtama = semua.some((c) => c.utama && !c.teknis);
      const utama = b.utama === true || (!id && !adaUtama);
      if (lama?.utama && b.utama === false) return { error: "Selalu harus ada satu lini utama. Centang Utama pada lini lain untuk memindahkannya." };
      if (utama && !lama?.utama && adaUtama && (await prisma.jurnal.count()) > 0) return { error: "Lini utama tidak bisa dipindah setelah ada jurnal: arti seluruh pembukuan lama akan berubah." };
      if (utama && b.aktif === false) return { error: "Lini utama tidak boleh dinonaktifkan." };
      const saklar = (k: "fiturPpn" | "fiturProyek" | "fiturPersediaan" | "fiturHutang" | "fiturAset" | "ikutAlokasi" | "entitasPelapor" | "penampungRefund" | "selaluDicatat", bawaan: boolean) => (typeof b[k] === "boolean" ? (b[k] as boolean) : lama?.[k] ?? bawaan);
      const awalanKategori = typeof b.awalanKategori === "string" ? b.awalanKategori.trim() : lama?.awalanKategori ?? "";
      if (awalanKategori && semua.some((c) => c.id !== id && c.awalanKategori.toLowerCase() === awalanKategori.toLowerCase())) return { error: "Awalan kategori itu sudah dipakai lini lain." };
      const kataRefund = typeof b.kataRefund === "string" ? b.kataRefund.toLowerCase().split(",").map((x) => x.trim()).filter(Boolean).join(",") : lama?.kataRefund ?? "";
      return { data: {
        ...(id ? {} : { id: kode.toLowerCase(), kode, prefixNomor: kode }),
        nama, urut: urutBaru, aktif: b.aktif !== false, utama: utama || !!lama?.utama, awalanKategori, kataRefund,
        fiturPpn: saklar("fiturPpn", true), fiturProyek: saklar("fiturProyek", true), fiturPersediaan: saklar("fiturPersediaan", true),
        fiturHutang: saklar("fiturHutang", true), fiturAset: saklar("fiturAset", true), ikutAlokasi: saklar("ikutAlokasi", !utama),
        entitasPelapor: saklar("entitasPelapor", utama), penampungRefund: saklar("penampungRefund", false), selaluDicatat: saklar("selaluDicatat", true),
      } };
    }
    case "peran-akun": {
      const peran = teks(b.peran), companyId = teks(b.companyId), akunKode = teks(b.akunKode);
      if (!adalahPeran(peran)) return { error: "Pilih peran akun." };
      if (companyId && !(await muatLini()).some((c) => c.id === companyId)) return { error: "Lini tidak dikenal." };
      const e = await akunAda(akunKode); if (e || !akunKode) return { error: e ?? "Akun wajib dipilih." };
      return { data: { peran, companyId, akunKode } };
    }
    case "sewa": {
      const nama = teks(b.nama), mulai = teks(b.mulai).slice(0, 7), bulan = Number(b.bulan), total = angkaId(b.total), companyId = teks(b.companyId);
      if (!nama || nama.length > 80) return { error: "Objek sewa wajib diisi (mis. kantor, gudang)." };
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mulai)) return { error: "Bulan mulai sewa berbentuk 2026-06." };
      if (!Number.isInteger(bulan) || bulan < 1 || bulan > 600) return { error: "Masa sewa: 1 sampai 600 bulan." };
      if (!(total > 0)) return { error: "Total sewa harus lebih dari 0." };
      if (!(await liniAktif()).some((c) => c.id === companyId)) return { error: "Pilih lini pemegang kontrak." };
      const aturanId = teksAtauNull(b.aturanId), akunBayar = teksAtauNull(b.akunBayar);
      if (aturanId && !(await prisma.aturanAlokasi.findUnique({ where: { id: aturanId } }))) return { error: "Aturan alokasi tidak ditemukan." };
      const e = await akunAda(akunBayar); if (e) return { error: e };
      return { data: { nama, mulai, bulan, total, companyId, aturanId, akunBayar, catatan: teksAtauNull(b.catatan) } };
    }
    case "kategori-aset": {
      const nama = teks(b.nama), metode = pilihan(b.metode, METODE_SUSUT), umur = Number(b.umurBulan);
      if (!nama || nama.length > 80) return { error: "Nama kategori wajib diisi (maksimal 80 huruf)." };
      if (!metode) return { error: "Metode harus Garis lurus, Saldo menurun, atau Tanpa penyusutan." };
      if (metode === "TANPA_SUSUT" ? !Number.isInteger(umur) || umur < 0 || umur > 600 : !Number.isInteger(umur) || umur < 1 || umur > 600) return { error: "Umur (bulan) harus bilangan bulat 1 sampai 600." };
      // Perubahan kategori hanya berlaku untuk aset BARU; aset yang sudah ada menyimpan umur dan metodenya sendiri (perubahan estimasi berlaku ke depan, PSAK 25).
      return { data: { nama, umurBulan: metode === "TANPA_SUSUT" ? 0 : umur, metode, aktif: b.aktif !== false, catatan: teksAtauNull(b.catatan) } };
    }
    case "ketetapan-lini": {
      const companyId = teks(b.companyId), kunci = teks(b.kunci), nilai = teks(b.nilai).replace(",", ".");
      if (!(await prisma.company.findFirst({ where: { id: companyId, teknis: false, aktif: true } }))) return { error: "Pilih lini yang aktif." };
      if (!["batas_aset", "umur_bulan", "persen_hpp"].includes(kunci)) return { error: "Ketetapan per lini yang tersedia: batas_aset, umur_bulan, dan persen_hpp." };
      const n = Number(nilai);
      if (kunci === "persen_hpp" && !(nilai !== "" && n > 0 && n <= 100)) return { error: "Persentase HPP: angka di atas 0 sampai 100, contoh 60." };
      if (!Number.isFinite(n) || n < 0) return { error: "Nilai harus angka 0 atau lebih. Hapus baris ini bila lini ingin kembali ke nilai bawaan." };
      if (kunci === "umur_bulan" && !(Number.isInteger(n) && n >= 1 && n <= 600)) return { error: "Umur bawaan aset: bilangan bulat 1 sampai 600 bulan." };
      return { data: { companyId, kunci, nilai: String(n) } };
    }
    case "saldo-dompet": {
      const rekeningId = teks(b.rekeningId), companyId = teks(b.companyId), saldo = angkaId(b.saldo);
      const rek = await prisma.rekening.findUnique({ where: { id: rekeningId } });
      if (!rek || rek.pemilik === "AKUN_LAIN") return { error: "Pilih dompet (rekening kas) yang ada di Pengaturan > Company & Rekening." };
      const utama = await idUtama();
      if (!(await liniAktif()).some((c) => c.id === companyId)) return { error: "Pilih lini." };
      const boleh = new Set(rek.companyBoleh.split(",").map((x) => x.trim()).filter(Boolean));
      const diizinkan = rek.pemilik === "UTAMA" ? companyId === utama : rek.mode === "SATU" ? (rek.companyId ?? companyId) === companyId : boleh.size === 0 || boleh.has(companyId);
      if (!diizinkan) return { error: `Dompet ${rek.nama} tidak dipakai lini ini. Atur lini pemakai di Pengaturan > Company & Rekening dulu.` };
      if (!Number.isFinite(saldo) || saldo < 0) return { error: "Saldo awal harus angka 0 atau lebih (saldo dompet tidak pernah minus; contoh 6585971,60)." };
      return { data: { rekeningId, companyId, saldo, catatan: teksAtauNull(b.catatan) } };
    }
    case "saldo-company": {
      const companyId = teks(b.companyId), akunKode = teks(b.akunKode), saldo = angkaId(b.saldo);
      const lini = await muatLini();
      if (!lini.some((c) => c.id === companyId && c.aktif)) return { error: "Pilih lini." };
      const P = await muatPeran(prisma);
      if (akunKode && akunKode === P.cari("LAWAN_SALDO_AWAL", companyId)) return { error: `Akun ${akunKode} dihitung otomatis sebagai lawan saldo awal.` };
      const e = await akunAda(akunKode); if (e || !akunKode) return { error: e ?? "Akun wajib diisi." };
      if (!Number.isFinite(saldo) || saldo === 0) return { error: "Saldo wajib diisi (angka bukan nol, sesuai sisi normal akun; contoh 21585971,60)." };
      const bulan = teks(b.bulan) || BULAN_PENCATATAN[0];
      if (!BULAN_PENCATATAN.includes(bulan)) return { error: "Bulan saldo awal tidak valid." };
      if ((await prisma.jurnal.count({ where: { companyId, sumber: { not: "SALDO_AWAL" }, tanggal: { lt: rentang(bulan).mulai } } })) > 0) return { error: "Lini ini sudah punya pembukuan sebelum bulan itu: saldo awalnya otomatis dari bulan sebelumnya." };
      const lain = await prisma.saldoAwalCompany.findFirst({ where: { companyId, bulan: { not: bulan }, ...(id ? { id: { not: id } } : {}) } });
      if (lain) return { error: `Saldo awal lini ini sudah diisi untuk bulan ${lain.bulan}. Satu lini hanya punya satu bulan mulai.` };
      if ((await liniTerkunci(bulan)).has(companyId)) return { error: `Bulan ${bulan} sudah dikunci untuk lini ini. Buka kunci dulu.` };
      return { data: { companyId, bulan, akunKode, saldo, catatan: teksAtauNull(b.catatan) } };
    }
    case "rekening-company": {
      if (!id) return { error: "Rekening baru ditambah di tabel Rekening." };
      const lama = await prisma.rekening.findUnique({ where: { id } });
      if (!lama) return { error: "Rekening tidak ditemukan." };
      const mode = pilihan(b.mode, MODE_REKENING), companyId = teksAtauNull(b.companyId);
      if (!mode) return { error: "Mode rekening harus SATU (milik satu company) atau BERSAMA (company ditentukan per transaksi)." };
      if (mode === "BERSAMA" && companyId) return { error: "Rekening bersama tidak punya satu company pemilik: kosongkan company-nya." };
      if (companyId) {
        const c = await prisma.company.findUnique({ where: { id: companyId } });
        if (!c || c.teknis || !c.aktif) return { error: "Company tidak valid." };
        if (lama.pemilik === "UTAMA" && companyId !== (await idUtama())) return { error: "Rekening milik lini utama harus dipetakan ke lini utama." };
      }
      if (lama.pemilik === "UTAMA" && mode !== "SATU") return { error: "Rekening milik lini utama tidak boleh bersama." };
      // Lini pemakai dompet bersama (id dipisah koma). Kosong = semua lini boleh. Dompet lini utama tidak punya daftar.
      const bolehMentah = teks(b.companyBoleh).toLowerCase().replace(/\s+/g, "");
      const boleh = [...new Set(bolehMentah.split(",").filter(Boolean))];
      if (mode === "SATU" && boleh.length) return { error: "Daftar lini pemakai hanya untuk dompet BERSAMA." };
      const sah = new Set((await liniAktif()).map((c) => c.id));
      const asing = boleh.find((x) => !sah.has(x));
      if (asing) return { error: `Lini "${asing}" tidak dikenal. Pakai id: ${[...sah].join(", ")}.` };
      if (lama.pemilik === "UTAMA" && boleh.length) return { error: "Dompet lini utama hanya untuk lini utama." };
      return { data: { mode, companyId, companyBoleh: boleh.join(",") } };
    }
    case "akun": {
      const kode = teks(b.kode), nama = teks(b.nama), kelompok = pilihan(b.kelompok, KELOMPOK), normal = pilihan(b.normalBalance, SALDO_NORMAL);
      if (!id && !/^[0-9A-Za-z-]{1,20}$/.test(kode)) return { error: "Kode akun wajib diisi (huruf/angka/strip, mis. 6-2500)." };
      if (!nama) return { error: "Nama akun wajib diisi." };
      if (!kelompok) return { error: "Kelompok akun tidak valid." };
      if (!normal) return { error: "Saldo normal harus DEBIT atau KREDIT." };
      if (id) {
        const lama = await prisma.akun.findUnique({ where: { id } });
        if (!lama) return { error: "Akun tidak ditemukan." };
        if (lama.kelompok !== kelompok || lama.normalBalance !== normal) {
          const [baris, saldo] = await Promise.all([prisma.jurnalBaris.count({ where: { akunKode: lama.kode } }), prisma.saldoAwalCompany.count({ where: { akunKode: lama.kode } })]);
          if (baris + saldo > 0) return { error: `Kelompok dan saldo normal akun ${lama.kode} tidak bisa diubah karena sudah dipakai di jurnal/saldo awal; laporan periode terkunci akan ikut berubah. Ubah namanya, atau buat akun baru.` };
        }
      }
      return { data: { ...(id ? {} : { kode }), nama, kelompok, normalBalance: normal, aktif: b.aktif !== false } };
    }
    case "rekening": {
      const nama = teks(b.nama), akunKode = teksAtauNull(b.akunKode), milik = teks(b.milik);
      if (!nama) return { error: "Nama rekening (persis seperti di data sumber) wajib diisi." };
      const e = await akunAda(akunKode); if (e) return { error: e };
      // Rekening berisi kas tanpa akun akan membuat transaksinya tidak terjurnal: diisi akun kas menurut Peta Peran Akun.
      const akunKas = akunKode ?? (milik === "bukan-kas" ? null : (await muatPeran(prisma)).cari("KAS", milik === "bersama" ? null : milik));
      if (!akunKas && milik !== "bukan-kas") return { error: "Pilih akun kas rekening ini (atau tunjuk peran Kas di Peta Peran Akun)." };
      const dasar = { nama, akunKode: akunKas, catatan: teksAtauNull(b.catatan) };
      // "Milik" = id company, "bersama", atau "bukan-kas"; dari situ diturunkan pemilik, mode, dan lini yang dibaca mesin jurnal.
      if (milik === "bukan-kas") return { data: { ...dasar, pemilik: "AKUN_LAIN" } };
      const sah = new Set((await liniAktif()).map((c) => c.id));
      if (milik === "bersama") {
        const lini = [...new Set(teks(b.lini).split(",").map((x) => x.trim()).filter(Boolean))];
        const asing = lini.find((x) => !sah.has(x));
        if (asing) return { error: `Lini "${asing}" tidak dikenal.` };
        if (lini.length === 1) return { error: "Rekening bersama butuh minimal dua lini. Bila hanya satu, pilih lini itu di kolom Milik." };
        return { data: { ...dasar, pemilik: "REKENING_LAIN", mode: "BERSAMA", companyId: null, companyBoleh: lini.join(",") } };
      }
      if (!sah.has(milik)) return { error: "Pilih kolom Milik: salah satu lini, Bersama, atau Bukan kas." };
      return { data: { ...dasar, pemilik: milik === (await idUtama()) ? "UTAMA" : "REKENING_LAIN", mode: "SATU", companyId: milik, companyBoleh: "" } };
    }
    case "kamus": {
      const arah = pilihan(b.arah, ARAH), nama = teks(b.nama), akunKode = teksAtauNull(b.akunKode);
      if (!arah) return { error: "Arah harus MASUK atau KELUAR." };
      if (!nama) return { error: "Nama kategori wajib diisi." };
      const e = await akunAda(akunKode); if (e) return { error: e };
      if (b.dicatat !== false && !akunKode) return { error: "Kategori yang dicatat di lini utama harus punya akun." };
      // Lini bisnis (selain lini utama): satu atau lebih (dipisah koma). Dua atau lebih = dibagi menurut porsi pendapatan (alokasi otomatis).
      const dipilih = (teksAtauNull(b.companyId) ?? "").split(",").map((x) => x.trim()).filter(Boolean);
      const utama = await idUtama();
      const sah = new Set((await daftarCompany()).filter((c) => c.id !== utama).map((c) => c.id));
      const asing = dipilih.find((x) => !sah.has(x));
      if (asing) return { error: `Lini "${asing}" tidak dikenal. Pilih dari daftar lini bisnis.` };
      const companyId = dipilih.length ? [...new Set(dipilih)].join(",") : null, akunCompanyKode = teksAtauNull(b.akunCompanyKode);
      const e2 = await akunAda(akunCompanyKode); if (e2) return { error: e2 };
      // Porsi tetap (opsional): "lini-a:40,lini-b:60". Kosong = dibagi menurut porsi pendapatan. Harus mencakup tepat lini yang dipilih dan berjumlah 100.
      const porsiMentah = teksAtauNull(b.porsiLini)?.replace(/\s+/g, "").replace(/%/g, "") ?? null;
      let porsiLini: string | null = null;
      if (porsiMentah) {
        const peta = bacaPorsi(porsiMentah), ids = [...new Set(dipilih)];
        if (ids.length < 2) return { error: "Porsi persen hanya untuk kategori dengan dua lini atau lebih." };
        if (!peta) return { error: "Porsi harus berbentuk lini-a:40,lini-b:60 dan berjumlah tepat 100." };
        if (peta.size !== ids.length || ids.some((i) => !peta.has(i))) return { error: `Porsi harus mencakup tepat lini yang dipilih (${ids.join(", ")}).` };
        porsiLini = [...peta].map(([i, n]) => `${i}:${n}`).join(",");
      }
      // Kolom Alokasi (bila dikirim) harus cocok dengan lini dan persen yang diisi.
      const modeAlokasi = pilihan(b.modeAlokasi, MODE_ALOKASI);
      if (modeAlokasi === "TIDAK" && dipilih.length >= 2) return { error: "Alokasi = Tidak, tetapi Lini Bisnis Alokasi berisi dua lini atau lebih. Pilih Ya atau Persentase, atau sisakan satu lini." };
      if (modeAlokasi && modeAlokasi !== "TIDAK" && new Set(dipilih).size < 2) return { error: "Alokasi Ya atau Persentase butuh minimal dua lini di Lini Bisnis Alokasi." };
      if (modeAlokasi === "PERSENTASE" && !porsiLini) return { error: "Alokasi = Persentase: isi porsi per lini, contoh lini-a:40,lini-b:60 (berjumlah 100)." };
      if (modeAlokasi === "YA") porsiLini = null;
      const aturanId = teksAtauNull(b.aturanId);
      if (aturanId && !(await prisma.aturanAlokasi.findUnique({ where: { id: aturanId } }))) return { error: "Aturan alokasi tidak ditemukan." };
      return { data: { ...("aturanId" in b ? { aturanId } : {}), arah, nama, akunKode, dicatat: b.dicatat !== false, kategoriAset: b.kategoriAset === true, catatan: teksAtauNull(b.catatan), companyId, akunCompanyKode, porsiLini, alokasi: (companyId ?? "").includes(",") } };
    }
    case "kata-kunci": {
      // Seperti Kamus: Dicatat + Akun. Dicatat = akun dipakai (AKUN); tidak dicentang = tidak dicatat (TIDAK_INPUT).
      const kataKunci = teks(b.kataKunci), akunKode = teksAtauNull(b.akunKode), dicatat = b.dicatat === true;
      if (kataKunci.length < 3) return { error: "Kata kunci minimal 3 huruf." };
      if (dicatat && !akunKode) return { error: "Kata kunci yang Dicatat harus punya akun." };
      const e = await akunAda(akunKode); if (e) return { error: e };
      const l = await liniSah(b.lini); if ("error" in l) return l;
      return { data: { ...l, kataKunci, tindakan: dicatat ? "AKUN" : "TIDAK_INPUT", akunKode: dicatat ? akunKode : null, aktif: true, ...(id ? {} : { alasan: "Kata kunci" }) } };
    }
    case "ketetapan": {
      const kunci = teks(b.kunci), nilai = teks(b.nilai);
      if (!id && !/^[a-z][a-z0-9_]{1,59}$/.test(kunci)) return { error: "Kunci ketetapan: huruf kecil, angka, garis bawah (mis. batas_aset)." };
      if (!nilai) return { error: "Nilai wajib diisi." };
      const idKunci = id ?? kunci;
      if (idKunci === "konsep_dompet") return { error: "Konsep dompet tidak diubah dari sini: mengubahnya menggeser jurnal Juni sampai November. Ikuti prosedur Langkah 6 di catatan Tahap 69 (bandingkan di salinan database, lalu setujui)." };
      if (idKunci === "batas_aset" && !(angkaId(nilai) > 0)) return { error: "Batas aset harus angka lebih dari 0." };
      if (idKunci === "umur_bulan" && !(Number.isInteger(Number(nilai)) && Number(nilai) >= 1 && Number(nilai) <= 600)) return { error: "Umur bawaan aset baru: bilangan bulat 1 sampai 600 (bulan)." };
      if (idKunci === "sewa_bulan" && !(Number.isInteger(Number(nilai)) && Number(nilai) >= 0 && Number(nilai) <= 600)) return { error: "Masa sewa: bilangan bulat 0 sampai 600 (bulan)." };
      if (idKunci === "sewa_total" && !(angkaId(nilai) >= 0)) return { error: "Total sewa harus angka 0 atau lebih." };
      if (idKunci === "sewa_mulai" && !/^\d{4}-\d{2}(-\d{2})?$/.test(nilai)) return { error: "Tanggal mulai sewa berbentuk 2026-06-01 (atau 2026-06)." };
      const rupiahPolos = ["batas_aset", "sewa_total", "kas_tunai", "dana_awal", "kurs_usd"].includes(idKunci);
      if (["kas_tunai", "dana_awal"].includes(idKunci) && !(angkaId(nilai) >= 0)) return { error: "Isi angka 0 atau lebih." };
      if (idKunci === "kurs_usd" && !(angkaId(nilai) > 0)) return { error: "Kurs harus angka lebih dari 0." };
      const ppn = Number(nilai.replace(",", "."));
      if (idKunci === "ppn_efektif" && !(ppn >= 0 && ppn < 1)) return { error: "Tarif PPN ditulis desimal, contoh 0.11 untuk 11%." };
      // Mesin jurnal membaca nilai ini dengan Number(): simpan dalam bentuk angka polos (500000), bukan 500.000.
      const nilaiSimpan = rupiahPolos ? String(angkaId(nilai)) : idKunci === "ppn_efektif" ? String(ppn) : nilai;
      return { data: { ...(id ? {} : { kunci }), nilai: nilaiSimpan, keterangan: teksAtauNull(b.keterangan) } };
    }
    case "hutang": {
      const kata = teks(b.kataKunci).toLowerCase(), jenis = pilihan(b.jenis, JENIS_HUTANG);
      if (kata.length < 3) return { error: "Kata kunci minimal 3 huruf." };
      if (kata.length > 80) return { error: "Kata kunci terlalu panjang (maksimal 80 huruf)." };
      if (!jenis) return { error: "Jenis harus PINJAMAN (uang masuk) atau PEMBAYARAN (uang keluar)." };
      const l = await liniSah(b.lini); if ("error" in l) return l;
      return { data: { ...l, kataKunci: kata, jenis, aktif: b.aktif !== false, catatan: teksAtauNull(b.catatan) } };
    }
    case "alias": {
      const alias = teks(b.alias), namaBaku = teks(b.namaBaku);
      if (!alias || !namaBaku) return { error: "Alias dan nama baku wajib diisi." };
      return { data: { alias, namaBaku, catatan: teksAtauNull(b.catatan) } };
    }
  }
}

function terjemahkan(e: unknown): Hasil {
  const kode = (e as { code?: string })?.code, pesan = e instanceof Error ? e.message : "";
  if (kode === "P2002" || /duplicate entry/i.test(pesan)) return gagal("Data dengan kode/nama yang sama sudah ada.", 409);
  if (kode === "P2003" || /foreign key/i.test(pesan)) return gagal("Data ini masih dipakai data lain, jadi tidak bisa dihapus/diubah. Untuk akun atau aturan, nonaktifkan saja.", 409);
  if (kode === "P2025") return gagal("Data tidak ditemukan (mungkin sudah dihapus).", 404);
  console.error(e);
  return gagal("Gagal menyimpan ke database.", 500);
}

/**
 * Satu tabel Kata Kunci di layar, dua tabel di database. Pilihan akun "HUTANG:..." disimpan sebagai kata kunci hutang
 * (diperiksa lebih dulu daripada kamus), selain itu kata kunci biasa. Baris hutang ber-id "h:...".
 */
async function simpanKataKunci(body: Data, id: string | null): Promise<Hasil> {
  const idHutang = id?.startsWith("h:") ? id.slice(2) : null, idBiasa = idHutang ? null : id;
  const akun = String(body.akunKode ?? "");
  try {
    if (akun.startsWith("HUTANG:")) {
      if (body.dicatat !== true) return gagal("Kata kunci hutang harus Dicatat. Untuk mematikannya, hapus barisnya.");
      const r = await periksa("hutang", { kataKunci: body.kataKunci, lini: body.lini, jenis: akun.slice(7), aktif: true }, idHutang);
      if ("error" in r) return gagal(r.error);
      const { catatan: _c, ...data } = r.data; void _c; // catatan lama tidak ditimpa
      if (idHutang) await prisma.kataKunciHutang.update({ where: { id: idHutang }, data });
      else await prisma.$transaction([prisma.kataKunciHutang.create({ data: data as never }), ...(idBiasa ? [prisma.aturanPengecualian.delete({ where: { id: idBiasa } })] : [])]);
    } else {
      const r = await periksa("kata-kunci", body, idBiasa);
      if ("error" in r) return gagal(r.error);
      if (idBiasa) await prisma.aturanPengecualian.update({ where: { id: idBiasa }, data: r.data });
      else await prisma.$transaction([prisma.aturanPengecualian.create({ data: r.data as never }), ...(idHutang ? [prisma.kataKunciHutang.delete({ where: { id: idHutang } })] : [])]);
    }
    return { ok: true };
  } catch (e) { return terjemahkan(e); }
}

/** Sesudah isian saldo awal berubah, jurnal saldo awal lini itu dipasang ulang. */
async function segarkanSaldoAwal(companyId: string | undefined) {
  if (!companyId) return;
  const utama = pilihUtama(await muatLini())?.id;
  if (!utama) return;
  await prisma.$transaction(async (tx) => { await pasangSaldoAwal(tx, companyId, await muatPeran(tx), utama); });
}

/** Menandai lini utama baru berarti melepas tanda dari lini lain. */
/** Lini baru ikut mencatat kategori yang sudah diatur per lini dan punya akun bawaan. */
async function ikutkanKategori(companyId: string) {
  const kamus = await prisma.kamusKategori.findMany({ where: { akunCompanyKode: { not: null }, akunPerCompany: { some: {} } }, select: { id: true, akunCompanyKode: true } });
  await prisma.kamusAkunCompany.createMany({ data: kamus.map((k) => ({ kamusId: k.id, companyId, akunKode: k.akunCompanyKode! })), skipDuplicates: true });
}

async function satuUtama(data: Data, id: string | null) {
  if (data.utama === true) await prisma.company.updateMany({ where: { id: { not: id ?? String(data.id) } }, data: { utama: false } });
}

export async function buat(t: NamaTabel, body: Data): Promise<Hasil> {
  if (t === "kata-kunci") return simpanKataKunci(body, null);
  if (t === "rekening-company") return gagal("Tabel ini hanya bisa diubah, tidak bisa ditambah dari sini.", 405);
  // Kategori baru dari tab satu lini: akun diisi khusus lini itu; di lini lain belum dicatat sampai diatur di tabnya.
  const cak = t === "kamus" ? String(body.cakupanLini ?? "") : "";
  if (cak && cak !== "all" && cak !== (await idUtama())) {
    const akun = typeof body.akunCompanyKode === "string" && body.akunCompanyKode ? body.akunCompanyKode : null;
    if (body.dicatatLini !== false && !akun) return gagal("Kategori yang dicatat di lini ini harus punya akun. Kosongkan centang Dicatat bila tidak dicatat.");
    const r = await periksa(t, { ...body, dicatat: false, akunKode: null }, null);
    if ("error" in r) return gagal(r.error);
    const { akunCompanyKode: _lama, ...sisa } = r.data; void _lama;
    try {
      await prisma.$transaction(async (tx) => {
        const baru = await tx.kamusKategori.create({ data: sisa as never });
        if (akun && body.dicatatLini !== false) await tx.kamusAkunCompany.create({ data: { kamusId: baru.id, companyId: cak, akunKode: akun } });
      });
      return { ok: true };
    } catch (e) { return terjemahkan(e); }
  }
  const r = await periksa(t, body, null);
  if ("error" in r) return gagal(r.error);
  // Kategori pengeluaran baru tanpa akun khusus lini lain memakai akun yang sama, supaya tidak ada lini yang diam-diam tidak mencatatnya.
  if (t === "kamus" && body.akunCompanyKode === undefined) r.data.akunCompanyKode = r.data.akunKode;
  try {
    await delegasi(t).create({ data: r.data });
    if (t === "company") await satuUtama(r.data, null);
    if (t === "company") await ikutkanKategori(String(r.data.id));
    if (t === "saldo-company") await segarkanSaldoAwal(String(r.data.companyId));
    return { ok: true };
  } catch (e) { return terjemahkan(e); }
}

export async function ubah(t: NamaTabel, id: string, body: Data): Promise<Hasil> {
  if (t === "kata-kunci") return simpanKataKunci(body, id);
  // Kamus dibuka dari tab satu lini bisnis: akun disimpan khusus lini itu. Kosong = kategori tidak dicatat di lini itu (tidak ikut jurnal).
  const cak = t === "kamus" ? String(body.cakupanLini ?? "") : "";
  const dariLini = !!cak && cak !== "all" && cak !== (await idUtama());
  const r = await periksa(t, dariLini ? { ...body, dicatat: false } : body, id); // aturan "dicatat harus punya akun" pada baris kategori hanya untuk tab lini utama
  if ("error" in r) return gagal(r.error);
  if (dariLini) {
    const { akunCompanyKode, dicatat: _d, akunKode: _a, ...sisa } = r.data; void _d; void _a; // kolom lini utama tidak disentuh dari tab lini lain
    let akun = typeof akunCompanyKode === "string" && akunCompanyKode ? akunCompanyKode : null;
    if (body.dicatatLini === false) akun = null; // tidak dicatat di lini ini
    else if (!akun) return gagal("Kategori yang dicatat di lini ini harus punya akun. Kosongkan centang Dicatat bila tidak dicatat.");
    try {
      await prisma.$transaction(async (tx) => {
        await tx.kamusKategori.update({ where: { id }, data: sisa });
        if (!akun) { await tx.kamusAkunCompany.deleteMany({ where: { kamusId: id, companyId: cak } }); return; }
        await tx.kamusAkunCompany.upsert({ where: { kamusId_companyId: { kamusId: id, companyId: cak } }, create: { kamusId: id, companyId: cak, akunKode: akun }, update: { akunKode: akun } });
      });
      return { ok: true };
    } catch (e) { return terjemahkan(e); }
  }
  try {
    // Ketetapan yang belum punya baris (pemasangan baru) dibuat saat pertama disimpan.
    if (t === "ketetapan") await prisma.ketetapan.upsert({ where: { kunci: id }, update: r.data, create: { ...r.data, kunci: id } as never });
    else await delegasi(t).update({ where: { [kunciUtama(t)]: id }, data: r.data });
    if (t === "company") await satuUtama(r.data, id);
    if (t === "saldo-company") await segarkanSaldoAwal(String(r.data.companyId));
    return { ok: true };
  } catch (e) { return terjemahkan(e); }
}

export async function hapus(t: NamaTabel, id: string): Promise<Hasil> {
  if (t === "company" || t === "rekening-company") return gagal("Tidak bisa dihapus dari sini (nonaktifkan lini bila tidak dipakai).", 405);
  if (t === "ketetapan" && KETETAPAN_DIPAKAI.includes(id)) return gagal(`Ketetapan "${id}" dibaca mesin jurnal, jadi tidak bisa dihapus. Ubah nilainya saja.`, 409);
  if (t === "kata-kunci" && id.startsWith("h:")) return hapus("hutang", id.slice(2));
  try {
    const saldo = t === "saldo-company" ? await prisma.saldoAwalCompany.findUnique({ where: { id } }) : null;
    if (saldo && (await liniTerkunci(saldo.bulan)).has(saldo.companyId)) return gagal(`Bulan ${saldo.bulan} sudah dikunci untuk lini ini. Buka kunci dulu.`, 409);
    await delegasi(t).delete({ where: { [kunciUtama(t)]: id } });
    if (saldo) await segarkanSaldoAwal(saldo.companyId);
    return { ok: true };
  } catch (e) { return terjemahkan(e); }
}

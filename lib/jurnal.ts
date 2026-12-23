// Perhitungan lini utama: pemilahan transaksi per bulan (termasuk klaim Aturan Alokasi), dana di rekening lain,
// proyek (PDP, uang muka, pengakuan pendapatan), dan jurnal saldo awal. Penyusunan jurnal semua lini ada di lib/mesin.ts.
import { Prisma, type PrismaClient } from "@prisma/client";
import { rentang, bulanDariTanggal, BULAN_PENCATATAN, hariSebelum } from "@/lib/periode";
import { prisma } from "@/lib/prisma";
import { aturanPemasukan, aturanPengeluaran, kunci, type Konteks, type HasilAturan } from "@/lib/aturan";
import { muatKonteksLain, pendapatanPerLini } from "@/lib/company-engine";
import { bagiAturan, berlaku, type Aturan } from "@/lib/alokasi";
import { cariHutang } from "@/lib/hutang";
import { cekSeimbang, type JurnalSpec, type BarisSpec } from "@/lib/jurnal-tipe";
import type { PetaPeran } from "@/lib/peran";

export { cekSeimbang, hariSebelum };
export type { JurnalSpec, BarisSpec };
type Tx = Prisma.TransactionClient | PrismaClient;

// Urutan sumber saat jurnal bertanggal sama (sama dengan V7: Pemasukan, Pengeluaran, Pindah Akun, Faktur, Koreksi, Otomatis).
const bulatkan = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- saldo awal

/** Bulan mulai pembukuan tiap lini menurut isian saldo awal. */
export async function bulanMulaiLini(tx: Tx): Promise<Map<string, string>> {
  const r = await tx.saldoAwalCompany.groupBy({ by: ["companyId"], _min: { bulan: true } });
  return new Map(r.map((x) => [x.companyId, x._min.bulan as string]));
}

/**
 * Membuat ulang jurnal saldo awal satu lini dari tabel saldo awal (positif = sisi normal akun), bertanggal sehari sebelum bulan mulai.
 * Untuk lini utama, PDP dan uang muka dirinci per proyek. Selisih debit/kredit masuk ke akun lawan saldo awal.
 */
export async function pasangSaldoAwal(tx: Prisma.TransactionClient, companyId: string, P: PetaPeran, utamaId: string): Promise<{ jumlahAkun: number; totalDebit: number }> {
  await tx.jurnal.deleteMany({ where: { sumber: "SALDO_AWAL", companyId } });
  const semua = await tx.saldoAwalCompany.findMany({ where: { companyId }, orderBy: [{ bulan: "asc" }, { akunKode: "asc" }] });
  if (!semua.length) return { jumlahAkun: 0, totalDebit: 0 };
  const bulan = semua[0].bulan, mulai = rentang(bulan).mulai;
  // Bila sudah ada pembukuan sebelum bulan itu, saldo awal = saldo akhir bulan lalu; isian manual diabaikan agar tidak ganda.
  if ((await tx.jurnal.count({ where: { companyId, sumber: { not: "SALDO_AWAL" }, tanggal: { lt: mulai } } })) > 0) return { jumlahAkun: 0, totalDebit: 0 };
  const awal = semua.filter((a) => a.bulan === bulan);
  const normal = new Map((await tx.akun.findMany()).map((a) => [a.kode, a.normalBalance]));
  const utama = companyId === utamaId;
  const spProyek = utama ? await tx.saldoAwalProyek.findMany() : [];
  const baris: BarisSpec[] = [];
  const isi = (akunKode: string, saldo: number, proyekId?: string) => baris.push({ akunKode, debit: saldo > 0 ? saldo : 0, kredit: saldo < 0 ? -saldo : 0, ...(proyekId ? { proyekId } : {}) });
  for (const a of awal) {
    const saldo = bulatkan((normal.get(a.akunKode) === "DEBIT" ? 1 : -1) * Number(a.saldo)); // debit positif
    if (saldo === 0) continue;
    const bagi = utama && a.akunKode === P.cari("PDP", companyId) ? spProyek.map((p) => ({ proyekId: p.proyekId, nilai: Number(p.pdpAwal) }))
      : utama && a.akunKode === P.cari("UANG_MUKA", companyId) ? spProyek.map((p) => ({ proyekId: p.proyekId, nilai: -Number(p.umAwal) }))
      : [];
    let sisa = saldo;
    for (const b of bagi) {
      if (b.nilai === 0) continue;
      isi(a.akunKode, b.nilai, b.proyekId);
      sisa = bulatkan(sisa - b.nilai);
    }
    if (sisa !== 0) isi(a.akunKode, sisa);
  }
  const d = bulatkan(baris.reduce((x, y) => x + y.debit, 0)), k = bulatkan(baris.reduce((x, y) => x + y.kredit, 0));
  if (d !== k) isi(P("LAWAN_SALDO_AWAL", companyId), bulatkan(k - d));
  if (!baris.length) return { jumlahAkun: 0, totalDebit: 0 };
  const tanggal = hariSebelum(bulan), periode = bulanDariTanggal(tanggal);
  const spec: JurnalSpec = { tanggal, uraian: "Saldo awal pencatatan", sumber: "SALDO_AWAL", sumberId: utama ? "saldo-awal" : `saldo-awal-${companyId}`, urutDalamSumber: 0, baris };
  cekSeimbang(spec);
  const lini = await tx.company.findUnique({ where: { id: companyId } });
  await tx.jurnal.create({
    data: {
      companyId, periode, nomor: utama ? "AWAL-001" : `${lini?.prefixNomor ?? companyId}-AWAL`, tanggal, uraian: spec.uraian, sumber: spec.sumber, sumberId: spec.sumberId, dibekukan: true,
      baris: { create: baris.map((b, i) => ({ urut: i + 1, akunKode: b.akunKode, debit: b.debit, kredit: b.kredit, proyekId: b.proyekId ?? null })) },
    },
  });
  return { jumlahAkun: awal.length, totalDebit: bulatkan(baris.reduce((x, b) => x + b.debit, 0)) };
}

// ---------------------------------------------------------------- Pemasukan dan Pengeluaran

/** Bagian transaksi yang dibagi lewat Aturan Alokasi dan diklaim di tahap lini utama. */
export type Klaim = { aturan: Aturan; pemegang: string | null; bagian: [string, number][] };
export type Hitungan = { trx: Prisma.TransaksiGetPayload<object>; h: HasilAturan & { klaim?: Klaim } };

/** Menerapkan aturan ke semua Pemasukan dan Pengeluaran satu bulan (tanpa menulis apa pun). */
const CACHE = new WeakMap<object, Map<string, Hitungan[]>>(); // hanya di dalam satu $transaction (aman: tidak melintasi hitung ulang)

export async function klasifikasiBulan(tx: Tx, k: Konteks, bulan: string): Promise<Hitungan[]> {
  const dipakai = tx !== (prisma as unknown) ? CACHE.get(tx) ?? CACHE.set(tx, new Map()).get(tx)! : null;
  const ada = dipakai?.get(bulan);
  if (ada) return ada;
  const hasil = await klasifikasiBulanTanpaCache(tx, k, bulan);
  dipakai?.set(bulan, hasil);
  return hasil;
}

async function klasifikasiBulanTanpaCache(tx: Tx, k: Konteks, bulan: string): Promise<Hitungan[]> {
  const { mulai, berikut } = rentang(bulan);
  const transaksi = await tx.transaksi.findMany({
    where: { arah: { in: ["MASUK", "KELUAR"] }, tanggal: { gte: mulai, lt: berikut } },
    orderBy: [{ tanggal: "asc" }, { baris: "asc" }],
  });
  const hasil: Hitungan[] = transaksi.map((trx) => {
    const masuk = {
      tanggal: trx.tanggal, uraian: trx.uraian, kategori: trx.kategori, rekening: trx.rekening, projectMentah: trx.projectMentah,
      nominal: Number(trx.nominal), keputusanManual: trx.keputusanManual,
      akunPilihan: trx.arah === "KELUAR" ? trx.akunDebitKode : trx.akunKreditKode,
    };
    return { trx, h: trx.arah === "MASUK" ? aturanPemasukan(k, masuk) : aturanPengeluaran(k, masuk) };
  });
  await klaimAlokasi(tx, k, bulan, hasil);
  return hasil;
}

/**
 * Aturan Alokasi yang melibatkan lini utama (sebagai penerima, atau uangnya ada di rekeningnya) mengklaim transaksi utuh,
 * kecuali yang sudah punya pilihan manual, nama proyek, atau dikenali sebagai hutang.
 */
async function klaimAlokasi(tx: Tx, k: Konteks, bulan: string, hasil: Hitungan[]): Promise<void> {
  let pendapatan: Map<string, number> | null = null;
  for (const x of hasil) {
    const { trx } = x;
    const arah = trx.arah as "MASUK" | "KELUAR";
    const kat = (arah === "MASUK" ? k.kamusMasuk : k.kamusKeluar).get(kunci(trx.kategori));
    const a = kat?.aturanId ? k.aturan.get(kat.aturanId) : null;
    if (!berlaku(a, bulan)) continue;
    const rek = k.rekening.get(kunci(trx.rekening));
    if (!rek?.akunKode || trx.keputusanManual || trx.companyManual || trx.akunDebitKode || trx.akunKreditKode || trx.projectMentah?.trim() || cariHutang(k.kataHutang, arah, trx.uraian)) continue;
    if (!a.lini.includes(k.utama.id) && rek.pemilik !== "UTAMA") continue;
    if (a.dasar === "PENDAPATAN" && !pendapatan) {
      const inputUtama = new Set(hasil.filter((y) => y.h.keputusan === "INPUT").map((y) => y.trx.id));
      pendapatan = pendapatanPerLini(await muatKonteksLain(tx, k), hasil.map((y) => y.trx), (t) => inputUtama.has(t.id));
    }
    const bagian = bagiAturan(a, bulatkan(Number(trx.nominal)), pendapatan ?? new Map());
    const bagianUtama = bagian.find(([c]) => c === k.utama.id)?.[1] ?? 0;
    const akunKategori = kat?.akunKode ?? k.P(arah === "MASUK" ? "TUNGGU_MASUK" : "TUNGGU_KELUAR", k.utama.id);
    const kas = k.P("KAS", k.utama.id);
    x.h = {
      ...x.h, keputusan: "INPUT", saran: "INPUT", alasan: `Dibagi menurut aturan alokasi "${a.nama}"`, hutang: null, asetBaru: false,
      akunDebit: arah === "MASUK" ? kas : akunKategori, akunKredit: arah === "MASUK" ? akunKategori : rek.akunKode, nominalJurnal: bagianUtama,
      klaim: { aturan: a, pemegang: rek.satu, bagian },
    };
  }
}

// ---------------------------------------------------------------- Dana PT Contoh di rekening lain

export type Dana = { awal: number; penerimaan: number; pengeluaran: number; terpakai: number; akhir: number };

/** Dana lini utama di rekening perorangan, dihitung berantai sejak awal pencatatan; hasil SEMUA bulan sampai `sampai` sekaligus (satu putaran). */
/** Bagian lini utama di semua dompet pada awal pembukuan: konsep dompet memakai isian Saldo Awal Dompet bila ada; selain itu Ketetapan dana_awal. */
async function danaAwal(tx: Tx, k: Konteks): Promise<number> {
  if (k.dompet) {
    const baris = await tx.saldoAwalDompet.findMany({ where: { companyId: k.utama.id, rekening: { pemilik: "REKENING_LAIN" } } });
    if (baris.length) return bulatkan(baris.reduce((t, x) => t + Number(x.saldo), 0));
  }
  return Number((await tx.ketetapan.findUnique({ where: { kunci: "dana_awal" } }))?.nilai ?? 0);
}

export async function hitungDanaPerBulan(tx: Tx, k: Konteks, sampai: string): Promise<Map<string, Dana>> {
  let awal = await danaAwal(tx, k);
  const hasil = new Map<string, Dana>();
  for (const b of BULAN_PENCATATAN) {
    if (b > sampai) break;
    const hit = await klasifikasiBulan(tx, k, b);
    const jml = (arah: string) => bulatkan(hit.filter(({ trx, h }) => trx.arah === arah && h.keputusan === "INPUT" && h.pemilikRekening === "REKENING_LAIN")
      .reduce((s, { h }) => s + h.nominalJurnal, 0));
    // Konsep dompet: PPN masukan yang dibayar dari dompet (faktur masukan, jurnal Cr kas PT Contoh) juga mengurangi bagian PT Contoh di dompet.
    let ppnDompet = 0;
    if (k.dompet) {
      for (const f of await tx.faktur.findMany({ where: { companyId: k.utama.id, jenis: "MASUKAN", masaPajak: b } })) {
        const r = k.rekening.get((f.dibayarDari ?? "").trim().toLowerCase());
        if (r?.akunKode && r.pemilik === "REKENING_LAIN") ppnDompet += bulatkan(Number(f.ppn));
      }
    }
    const penerimaan = jml("MASUK"), pengeluaran = bulatkan(jml("KELUAR") + ppnDompet);
    // Konsep dompet: seluruh pengeluaran PT Contoh dari dompet mengurangi bagian PT Contoh (boleh minus = memakai uang pihak lain; hanya peringatan).
    const terpakai = k.dompet ? pengeluaran : bulatkan(Math.min(awal + penerimaan, pengeluaran));
    const akhir = bulatkan(awal + penerimaan - terpakai);
    hasil.set(b, { awal, penerimaan, pengeluaran, terpakai, akhir });
    awal = akhir;
  }
  return hasil;
}

/** Dana PT Contoh di rekening perorangan pada bulan yang diminta. */
export async function hitungDana(tx: Tx, k: Konteks, bulan: string): Promise<Dana> {
  const semua = await hitungDanaPerBulan(tx, k, bulan);
  const awal = await danaAwal(tx, k);
  return semua.get(bulan) ?? { awal, penerimaan: 0, pengeluaran: 0, terpakai: 0, akhir: awal };
}

// ---------------------------------------------------------------- proyek: PDP, uang muka, pengakuan pendapatan

export type RingkasanProyek = {
  proyekId: string; nama: string; atasNama: string; tanggalSelesai: Date | null; dpp: number;
  pdpAwal: number; biaya: number; umAwal: number; diterima: number; selesai: boolean;
  pendapatan: number; hpp: number; umDipakai: number; piutangBaru: number; pdpAkhir: number; umAkhir: number;
};

/** Padanan tab Ringkasan Proyek V7, dihitung berantai dari saldo awal proyek sampai bulan yang diminta. */
export async function hitungProyek(tx: Tx, k: Konteks, bulan: string): Promise<RingkasanProyek[]> {
  const [proyek, saldo, ket] = await Promise.all([
    tx.proyek.findMany({ orderBy: { nomor: "asc" } }), tx.saldoAwalProyek.findMany(), tx.ketetapan.findUnique({ where: { kunci: "ppn_efektif" } }),
  ]);
  const ppn = Number(ket?.nilai ?? 0.11);
  const sa = new Map(saldo.map((x) => [x.proyekId, x]));
  const keadaan = new Map(proyek.map((p) => [p.id, { pdp: Number(sa.get(p.id)?.pdpAwal ?? 0), um: Number(sa.get(p.id)?.umAwal ?? 0) }]));
  let hasil: RingkasanProyek[] = [];
  for (const b of BULAN_PENCATATAN) {
    if (b > bulan) break;
    const hit = await klasifikasiBulan(tx, k, b);
    const { mulai, berikut } = rentang(b);
    hasil = proyek.map((p) => {
      const st = keadaan.get(p.id)!;
      const dpp = p.dppManual != null ? Number(p.dppManual) : p.hargaTermasukPpn ? Number(p.harga) / (1 + ppn) : Number(p.harga);
      const biaya = bulatkan(hit.filter(({ trx, h }) => trx.arah === "KELUAR" && h.proyekId === p.id && !h.klaim && h.akunDebit === k.P.cari("PDP", k.utama.id)).reduce((z, { h }) => z + h.nominalJurnal, 0));
      const diterima = bulatkan(hit.filter(({ trx, h }) => trx.arah === "MASUK" && h.proyekId === p.id && !h.klaim && h.akunKredit === k.P.cari("UANG_MUKA", k.utama.id)).reduce((z, { h }) => z + h.nominalJurnal, 0));
      const selesai = p.atasNama === "UTAMA" && !!p.tanggalSelesai && p.tanggalSelesai.getTime() >= mulai.getTime() && p.tanggalSelesai.getTime() < berikut.getTime();
      const hpp = selesai ? st.pdp + biaya : 0;
      const umDipakai = selesai ? Math.min(st.um + diterima, dpp) : 0;
      const r: RingkasanProyek = {
        proyekId: p.id, nama: p.nama, atasNama: p.atasNama, tanggalSelesai: p.tanggalSelesai, dpp,
        pdpAwal: st.pdp, biaya, umAwal: st.um, diterima, selesai,
        pendapatan: selesai ? dpp : 0, hpp: bulatkan(hpp), umDipakai: bulatkan(umDipakai), piutangBaru: selesai ? bulatkan(dpp - umDipakai) : 0,
        pdpAkhir: bulatkan(st.pdp + biaya - hpp), umAkhir: bulatkan(st.um + diterima - umDipakai),
      };
      st.pdp = r.pdpAkhir; st.um = r.umAkhir;
      return r;
    });
  }
  return hasil;
}

export function jurnalProyek(ringkasan: RingkasanProyek[], bulan: string, k: Konteks): JurnalSpec[] {
  const tgl = akhirBulan(bulan);
  const sel = ringkasan.filter((r) => r.selesai);
  const akun = (p: Parameters<PetaPeran>[0]) => k.P(p, k.utama.id);
  const spec = (uraian: string, urut: number, baris: BarisSpec[]): JurnalSpec[] => (baris.length === 0 ? [] : [{
    tanggal: tgl, uraian, sumber: "OTOMATIS", sumberId: `otomatis-${uraian}`, urutDalamSumber: urut, baris,
  }]);
  const um: BarisSpec[] = [], piutang: BarisSpec[] = [], hpp: BarisSpec[] = [];
  for (const r of sel) {
    if (r.umDipakai > 0) um.push({ akunKode: akun("UANG_MUKA"), debit: r.umDipakai, kredit: 0, proyekId: r.proyekId }, { akunKode: akun("PENDAPATAN_PROYEK"), debit: 0, kredit: r.umDipakai, proyekId: r.proyekId });
    if (r.piutangBaru > 0) piutang.push({ akunKode: akun("PIUTANG"), debit: r.piutangBaru, kredit: 0, proyekId: r.proyekId }, { akunKode: akun("PENDAPATAN_PROYEK"), debit: 0, kredit: r.piutangBaru, proyekId: r.proyekId });
    if (r.hpp > 0) hpp.push({ akunKode: akun("HPP_PROYEK"), debit: r.hpp, kredit: 0, proyekId: r.proyekId }, { akunKode: akun("PDP"), debit: 0, kredit: r.hpp, proyekId: r.proyekId });
  }
  return [
    ...spec("Pengakuan pendapatan proyek dari uang muka", 10, um),
    ...spec("Pengakuan pendapatan proyek menjadi piutang", 11, piutang),
    ...spec("HPP proyek diakui", 12, hpp),
  ];
}

const akhirBulan = (bulan: string) => new Date(rentang(bulan).berikut.getTime() - 86400000);

// Cek akhir bulan (padanan tab Cek V7). Status akhir AMAN hanya bila tidak ada SALAH atau ISI DULU.
import { prisma } from "@/lib/prisma";
import { rentang } from "@/lib/periode";
import { labaRugi, neraca, neracaSaldo, perubahanEkuitas } from "@/lib/laporan";
import { konteks, proyekBulan, danaBulan } from "@/lib/tampil-cache";
import { idUtama } from "@/lib/company";

export type HasilCek = { pemeriksaan: string; hasil: "OK" | "SALAH" | "ISI DULU"; keterangan: string; nilai?: number };
const adaSelisih = (a: number, b = 0) => Math.abs(a - b) > 1;

export async function cekAkhirBulan(bulan: string): Promise<{ baris: HasilCek[]; status: "AMAN" | "PERLU DICEK" }> {
  const { mulai, berikut } = rentang(bulan);
  const utama = await idUtama();
  const [ns, nr, lr, pe, saldoAwal, jurnalBaris, review, tahan, manualTanpaAlasan, kasBank, ket, k] = await Promise.all([
    neracaSaldo(bulan), neraca(bulan), labaRugi(bulan), perubahanEkuitas(bulan),
    prisma.jurnalBaris.aggregate({ where: { jurnal: { companyId: utama, sumber: "SALDO_AWAL" } }, _sum: { debit: true, kredit: true } }),
    prisma.jurnalBaris.groupBy({ by: ["jurnalId"], where: { jurnal: { companyId: utama, tanggal: { gte: mulai, lt: berikut } } }, _sum: { debit: true, kredit: true } }),
    prisma.transaksi.count({ where: { tanggal: { gte: mulai, lt: berikut }, keputusan: "REVIEW" } }),
    prisma.transaksi.count({ where: { tanggal: { gte: mulai, lt: berikut }, keputusan: "REVIEW", alasan: { contains: "belum ada" } } }),
    prisma.transaksi.count({ where: { tanggal: { gte: mulai, lt: berikut }, dipilihManual: true, OR: [{ alasanManual: null }, { alasanManual: "" }] } }),
    prisma.saldoKasBank.findMany({ where: { bulan }, include: { kasBank: true } }),
    prisma.ketetapan.findMany(), konteks(),
  ]);
  const baris: HasilCek[] = [];
  const tambah = (pemeriksaan: string, ok: boolean, keterangan: string) => baris.push({ pemeriksaan, hasil: ok ? "OK" : "SALAH", keterangan });

  tambah("Saldo awal seimbang", !adaSelisih(Number(saldoAwal._sum.debit ?? 0), Number(saldoAwal._sum.kredit ?? 0)), "Debit dan kredit jurnal saldo awal harus sama.");
  tambah("Jurnal seimbang (debit = kredit)", jurnalBaris.every((j) => !adaSelisih(Number(j._sum.debit), Number(j._sum.kredit))), "Bila SALAH: ada jurnal tidak seimbang.");
  tambah("Neraca seimbang", Math.abs(nr.selisih) < 1, "Total Aset = Liabilitas + Ekuitas.");
  const t = ns.total;
  tambah("Neraca Saldo seimbang", !adaSelisih(t.awalD, t.awalK) && !adaSelisih(t.mutD, t.mutK) && !adaSelisih(t.akhirD, t.akhirK), "Debit = kredit pada saldo awal, mutasi, saldo akhir.");
  tambah("Laba Rugi sama dengan Buku Besar", !adaSelisih(lr.labaBersihAkumulasi, nr.labaBerjalanAkhir), "Bila SALAH: ada akun belum tampil di Laba Rugi.");
  tambah("Perubahan Ekuitas sama dengan Neraca", Math.abs(pe.selisihDenganNeraca) < 1, "Saldo akhir ekuitas di dua laporan harus sama.");
  tambah("Tidak ada kategori / rekening / lini / proyek yang belum terdaftar", tahan === 0, "Tambahkan di Pengaturan, lalu hitung ulang.");
  tambah("Tidak ada baris yang ditahan (Cek)", review === 0, "Putuskan di menu Jurnal Umum.");
  tambah("Alasan terisi bila pilihan berbeda dari saran", manualTanpaAlasan === 0, "Isi alasan pada pilihan manual.");
  const saldoAkun = (kode: string) => { const b = ns.baris.find((x) => x.kode === kode); return (b?.akhirD ?? 0) - (b?.akhirK ?? 0); };
  const tunggu = [k.P.cari("TUNGGU_KELUAR", utama), k.P.cari("TUNGGU_MASUK", utama)].filter((x): x is string => !!x);
  tambah(`Tidak ada akun 'Menunggu Klasifikasi' (${tunggu.join(", ")})`, tunggu.every((x) => !adaSelisih(saldoAkun(x))), "Tentukan akun yang benar.");
  tambah("Kode akun di Koreksi semuanya dikenal", true, "Dijamin oleh basis data (kunci asing).");

  const ring = await proyekBulan(bulan);
  const diakui = ring.filter((r) => r.selesai);
  const faktur = await prisma.faktur.findMany({ where: { jenis: "KELUARAN", masaPajak: bulan, proyekId: { in: diakui.map((r) => r.proyekId) } } });
  const tanpaFaktur = diakui.filter((r) => !faktur.some((f) => f.proyekId === r.proyekId));
  tambah("Setiap proyek yang diakui bulan ini punya faktur keluaran masa bulan ini", tanpaFaktur.length === 0,
    tanpaFaktur.length ? `Belum ada: ${tanpaFaktur.map((r) => r.nama).join(", ")}` : "PPN keluaran tidak dijurnal bila faktur belum ada.");

  // Saldo bank dari tab "Kas dan Bank" (isian manual, semua kolom bank dijumlahkan). Kas tunai dan dana di rekening lain otomatis (ketetapan, hitungDana).
  const bank = kasBank.length === 0 ? null : kasBank.reduce((t, x) => t + Number(x.saldo), 0);
  baris.push(bank === null
    ? { pemeriksaan: "Saldo bank akhir bulan (isi manual dari mutasi bank)", hasil: "ISI DULU", keterangan: "Isi saldo bank akhir bulan di menu Kas dan Bank." }
    : { pemeriksaan: "Saldo bank akhir bulan (isi manual dari mutasi bank)", hasil: "OK", keterangan: "Terisi.", nilai: bank });
  const dana = await danaBulan(bulan);
  const kasTunai = Number(ket.find((x) => x.kunci === "kas_tunai")?.nilai ?? 0);
  const buku = saldoAkun(k.P("KAS", utama));
  if (bank === null) baris.push({ pemeriksaan: "Kas dan Bank buku = saldo bank + kas tunai + dana di rekening lain", hasil: "ISI DULU", keterangan: "Menunggu saldo bank di menu Kas dan Bank." });
  else baris.push({ pemeriksaan: "Kas dan Bank buku = saldo bank + kas tunai + dana di rekening lain", hasil: adaSelisih(buku, bank + kasTunai + dana.akhir) ? "SALAH" : "OK",
    keterangan: `Buku ${buku.toFixed(2)} vs bank+tunai+dana ${(bank + kasTunai + dana.akhir).toFixed(2)}. Selisih = transaksi bank belum tercatat atau salah rekening.`, nilai: buku - (bank + kasTunai + dana.akhir) });
  return { baris, status: baris.some((b) => b.hasil !== "OK") ? "PERLU DICEK" : "AMAN" };
}

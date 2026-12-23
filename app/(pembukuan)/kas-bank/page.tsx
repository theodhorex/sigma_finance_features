import { prisma } from "@/lib/prisma";
import { AppShell, SectionCard } from "@/components/ui/Shell";
import TabelKasBank, { type KolomBank } from "@/components/TabelKasBank";
import { BULAN_PENCATATAN } from "@/lib/periode";
import { BULAN_SEBELUM_MULAI, BULAN_TAHUN } from "@/lib/kasbank";
import { hitungDanaPerBulan } from "@/lib/jurnal";
import { muatKonteks } from "@/lib/aturan";
import { liniUtama } from "@/lib/company";
import { muatPeran } from "@/lib/peran";

export const dynamic = "force-dynamic";

// Saldo akhir bulan per bank/kas, diisi manual tiap bulan. Dipakai Cek rekonsiliasi kas di Laporan Keuangan.
export default async function HalamanKasBank() {
  const utama = await liniUtama();
  const akunKas = (await muatPeran(prisma)).cari("KAS", utama.id) ?? "";
  const [bank, saldo, periode, jurnal, ketetapan] = await Promise.all([
    prisma.kasBank.findMany({ orderBy: [{ urut: "asc" }, { nama: "asc" }] }),
    prisma.saldoKasBank.findMany({ where: { bulan: { in: BULAN_TAHUN } } }),
    prisma.periodeCompany.findMany({ where: { companyId: utama.id, status: "TERKUNCI" }, select: { bulan: true } }),
    prisma.jurnal.groupBy({ by: ["periode"], where: { companyId: utama.id, sumber: { not: "SALDO_AWAL" } } }),
    prisma.ketetapan.findMany({ where: { kunci: { in: ["kas_tunai", "dana_awal"] } } }),
  ]);
  const kolom: KolomBank[] = bank.map((b) => ({ id: b.id, nama: b.nama }));
  const nilai: Record<string, number> = {};
  for (const s of saldo) nilai[`${s.bulan}|${s.kasBankId}`] = Number(s.saldo);
  // Bulan yang sudah berjurnal wajib diisi: sel kosongnya ditandai.
  const bulanAda = BULAN_PENCATATAN.filter((b) => jurnal.some((x) => x.periode === b));
  const terakhir = bulanAda[bulanAda.length - 1] ?? null;
  const wajib = terakhir ? BULAN_TAHUN.filter((b) => b >= BULAN_PENCATATAN[0] && b <= terakhir) : [];

  // Kolom otomatis (tidak bisa diisi): Kas = ketetapan kas_tunai; dana lini utama di rekening lain = hasil olah data pemasukan/pengeluaran
  // rekening perorangan (hitungDana). bulan sebelum mulai = posisi awal; setelah bulan terakhir berjurnal belum dihitung.
  const ket = new Map(ketetapan.map((x) => [x.kunci, Number(x.nilai)]));
  const kasTunai = ket.get("kas_tunai") ?? 0, danaAwal = ket.get("dana_awal") ?? 0;
  const dana = terakhir ? await hitungDanaPerBulan(prisma, await muatKonteks(prisma), terakhir) : new Map();
  const otomatis: Record<string, { kas: number; dana: number } | null> = {};
  for (const b of BULAN_TAHUN) {
    if (b === BULAN_SEBELUM_MULAI) otomatis[b] = { kas: kasTunai, dana: danaAwal };
    else if (dana.has(b)) otomatis[b] = { kas: kasTunai, dana: dana.get(b)!.akhir };
    else otomatis[b] = null;
  }

  return (
    <AppShell aktif="kas-bank" judul="Kas dan Bank" subjudul="Saldo akhir bulan: bank diisi manual dari mutasi bank; Kas dan dana di rekening lain otomatis">
      <SectionCard judul="Saldo akhir bulan" ikon="bank">
        <TabelKasBank namaLini={utama.nama} kolom={kolom} nilai={nilai} bulan={BULAN_TAHUN} wajib={wajib} otomatis={otomatis} terkunci={periode.map((p) => p.bulan)} />
        <p className="mt-4 text-xs leading-relaxed text-ink-soft">
          Kolom <b>bank</b> diisi manual dari mutasi bank; tambahkan kolom hanya untuk bank milik {utama.nama}. Kolom <b>Kas</b> dan <b>Dana {utama.nama} di Rekening Lain</b> bersifat <b>otomatis</b> dan tidak bisa diisi:
          Kas mengikuti isian <b>Kas tunai</b> di Pengaturan › Saldo Awal, dan dana tersebut dihitung dari hasil olah data pemasukan dan pengeluaran rekening perorangan sesuai ketentuan pembukuan. Jumlah semua kolom
          dibandingkan dengan saldo buku akun {akunKas} pada pemeriksaan <b>&ldquo;Kas dan Bank buku = saldo bank + kas tunai + dana di rekening lain&rdquo;</b> di Laporan Keuangan.
        </p>
      </SectionCard>
    </AppShell>
  );
}

// Saldo awal buku tiap lini per bulan. Bila bulan sebelumnya sudah ada pembukuan, angkanya otomatis
// (saldo akhir bulan lalu); bila belum ada riwayat, diisi manual di sini.
import { prisma } from "@/lib/prisma";
import { neracaSaldo } from "@/lib/laporan";
import { muatLini, pilihUtama } from "@/lib/company";
import { muatPeran } from "@/lib/peran";
import { BULAN_PENCATATAN, NAMA_BULAN, rentang } from "@/lib/periode";
import PilihBulan from "@/components/PilihBulan";
import TabelKetentuan from "@/components/TabelKetentuan";
import TabelPengaturan from "@/components/TabelPengaturan";
import { SectionCard } from "@/components/ui/Shell";

const NERACA = ["ASET", "LIABILITAS", "EKUITAS"];
const rp = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nama = (b: string) => `${NAMA_BULAN[Number(b.slice(5))]} ${b.slice(0, 4)}`;

export default async function SaldoAwalPanel({ bulan: diminta }: { bulan?: string }) {
  const bulan = diminta && BULAN_PENCATATAN.includes(diminta) ? diminta : BULAN_PENCATATAN[0];
  const { mulai } = rentang(bulan);
  const [lini, P] = await Promise.all([muatLini(), muatPeran(prisma)]);
  const utama = pilihUtama(lini);
  const COMPANY = lini.filter((c) => c.aktif).map((c) => ({ nilai: c.id, label: c.nama }));
  if (!utama) return <p className="rounded-lg bg-netral-soft px-4 py-3 text-sm">Belum ada lini bisnis. Tambahkan dulu di Pengaturan › Lini Bisnis &amp; Rekening.</p>;
  const lawan = P.cari("LAWAN_SALDO_AWAL");
  const [akun, rows, jurnalLalu] = await Promise.all([
    prisma.akun.findMany({ where: { aktif: true, ...(lawan ? { kode: { not: lawan } } : {}) }, orderBy: { kode: "asc" } }),
    prisma.saldoAwalCompany.findMany({ orderBy: [{ companyId: "asc" }, { akunKode: "asc" }] }),
    prisma.jurnal.groupBy({ by: ["companyId"], where: { sumber: { not: "SALDO_AWAL" }, tanggal: { lt: mulai } }, _count: true }),
  ]);
  const adaJurnal = new Set(jurnalLalu.map((j) => j.companyId));
  const otomatis = COMPANY.filter((c) => adaJurnal.has(c.nilai));
  const manual = COMPANY.filter((c) => !adaJurnal.has(c.nilai) && !rows.some((r) => r.companyId === c.nilai && r.bulan < bulan));
  const menunggu = COMPANY.filter((c) => !otomatis.includes(c) && !manual.includes(c)); // saldo awalnya ada di bulan lebih awal, belum disinkron
  const isian = rows.filter((r) => r.bulan === bulan);
  const diabaikan = isian.filter((r) => adaJurnal.has(r.companyId));

  const hasil = await Promise.all(otomatis.map(async (c) => {
    const { baris } = await neracaSaldo(bulan, c.nilai);
    const neraca = baris.filter((b) => NERACA.includes(b.kelompok))
      .map((b) => ({ kode: b.kode, nama: b.nama, saldo: b.kelompok === "ASET" ? b.awalD - b.awalK : b.awalK - b.awalD })).filter((b) => b.saldo !== 0);
    const laba = baris.filter((b) => !NERACA.includes(b.kelompok)).reduce((t, b) => t + b.awalK - b.awalD, 0);
    if (Math.abs(laba) >= 0.005) neraca.push({ kode: "", nama: "Laba/rugi berjalan", saldo: laba });
    return { ...c, neraca };
  }));

  return (
    <div className="space-y-6">
      <PilihBulan dasar="/pengaturan" bulan={bulan} params={{ bagian: "saldo-company" }} className="" tanpaCompany />

      {hasil.length > 0 && (
        <SectionCard judul={`Otomatis: saldo awal ${nama(bulan)}`} ikon="modal">
          <p className="mb-4 text-sm text-ink-soft">Diambil dari saldo akhir bulan sebelumnya menurut jurnal, sama dengan laporan keuangan. Tidak bisa diketik; bila keliru, koreksi lewat Jurnal Umum. Pastikan bulan sebelumnya sudah disinkron.</p>
          <div className="grid gap-5 xl:grid-cols-2">
            {hasil.map((c) => (
              <table key={c.nilai} className="tabel-rapi h-fit w-full text-sm">
                <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft"><th>{c.label}</th><th className="text-right">Saldo (Rp)</th></tr></thead>
                <tbody>
                  {c.neraca.map((b) => (
                    <tr key={b.kode || b.nama} className="border-b border-line/60"><td>{b.kode && <span className="mr-2 font-mono text-xs">{b.kode}</span>}{b.nama}</td><td className="text-right tabular-nums">{rp(b.saldo)}</td></tr>
                  ))}
                  {c.neraca.length === 0 && <tr><td colSpan={2} className="text-ink-soft">Semua saldo nol.</td></tr>}
                </tbody>
              </table>
            ))}
          </div>
        </SectionCard>
      )}

      {diabaikan.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-800 ring-1 ring-amber-200">{diabaikan.length} isian manual bulan ini <b>diabaikan</b> karena bulan sebelumnya sudah ada pembukuan. Hapus isian tersebut di tabel di bawah.</p>
      )}
      {menunggu.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-800 ring-1 ring-amber-200">{menunggu.map((c) => c.label).join(", ")}: saldo awal sudah diisi di bulan yang lebih awal tetapi belum disinkron. Klik Sinkron di Laporan Keuangan untuk bulan itu.</p>
      )}

      {(manual.length > 0 || diabaikan.length > 0) && (
        <SectionCard judul={`Isi manual: saldo awal ${nama(bulan)} (${isian.length})`} ikon="modal">
          <p className="mb-4 text-sm text-ink-soft">Untuk lini yang belum punya pembukuan sebelum bulan ini. Satu lini hanya punya satu bulan mulai. Isi sisi normal akun (aset bernilai positif bila debit); selisihnya otomatis masuk akun <b>{lawan ?? "lawan saldo awal"}</b> (peran &quot;Lawan selisih saldo awal&quot;).</p>
          <TabelPengaturan key={bulan} tabel="saldo-company" kunciId="id" namaBaris="saldo awal" bolehHapus bolehTambah={manual.length > 0} isianTetap={{ bulan }}
            kolom={[
              { kunci: "companyId", label: "Lini", tipe: "pilihan", opsi: manual.length ? manual : COMPANY, lebar: "170px" },
              { kunci: "akunKode", label: "Akun", tipe: "pilihan", opsi: akun.map((a) => ({ nilai: a.kode, label: `${a.kode} ${a.nama}` })), lebar: "300px" },
              { kunci: "saldo", label: "Saldo (Rp)", tipe: "teks", lebar: "170px" },
              { kunci: "catatan", label: "Catatan", tipe: "teks" },
            ]}
            baris={isian.map((x) => ({ id: x.id, companyId: x.companyId, akunKode: x.akunKode, saldo: String(x.saldo), catatan: x.catatan ?? "" }))} />
        </SectionCard>
      )}

      <SectionCard judul={`${utama.nama}: kas tunai dan dana awal`} ikon="bank">
        <p className="mb-4 text-sm text-ink-soft">Dua angka milik buku lini utama ini tidak mengikuti pilihan bulan di atas.</p>
        <TabelKetentuan daftar={[
          { kunci: "kas_tunai", nama: "Kas tunai (Rp)", keterangan: "Jumlah kas tunai, dipakai sama di tiap bulan" },
          { kunci: "dana_awal", nama: "Dana di rekening lain, awal (Rp)", keterangan: "Posisi sebelum bulan pertama pembukuan" },
        ]} />
      </SectionCard>
    </div>
  );
}

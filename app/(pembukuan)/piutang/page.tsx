import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { AppShell, SectionCard, StatTile, BarisKosong } from "@/components/ui/Shell";
import PilihBulan from "@/components/PilihBulan";
import TambahPiutang from "@/components/TambahPiutang";
import TabelPiutang, { type BarisPiutang } from "@/components/TabelPiutang";
import { BULAN_PENCATATAN, bulanValid, formatTanggalId, labelBulan, tanggalPendek } from "@/lib/periode";
import { hitungProyek } from "@/lib/jurnal";
import { muatKonteks } from "@/lib/aturan";
import { rpBulat, rupiah } from "@/lib/format";
import { resolveCompany, daftarCompany, liniUtama } from "@/lib/company";
import { lunas as sudahLunas, sisaPiutang, totalPiutang, type JenisPiutang } from "@/lib/piutang-engine";

export const dynamic = "force-dynamic";

const HARI = 86400000;
function statusProyek(s: string): Pick<BarisPiutang, "statusLabel" | "statusNada"> {
  const t = s.trim().toLowerCase();
  if (t === "done") return { statusLabel: "Completed", statusNada: "hijau" };
  if (t.includes("berjalan")) return { statusLabel: "On progress", statusNada: "biru" };
  if (t.includes("belum dibayar")) return { statusLabel: "Belum dibayar", statusNada: "amber" };
  if (!t) return { statusLabel: "-", statusNada: "abu" };
  return { statusLabel: s.trim(), statusNada: "abu" };
}

export default async function HalamanPiutang({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const tab: "daftar" | "kertas" = p.tab === "kertas" ? "kertas" : "daftar";
  const company = await resolveCompany(p.company);
  if (tab === "kertas" && !company.utama) return (
    <AppShell aktif="piutang" judul="Piutang" subjudul="Kertas kerja akuntansi">
      <BarisKosong pesan="Kertas kerja (PDP, uang muka, pengakuan pendapatan) hanya tersedia untuk lini utama, karena pengakuan proyek dibukukan di sana." />
    </AppShell>
  );
  if (tab === "kertas") return <KertasKerja bulanParam={typeof p.bulan === "string" ? p.bulan : undefined} />;

  // ---- Daftar Piutang: nilai, penerimaan, dan sisa piutang tiap proyek dari seluruh transaksi bertanda proyek (semua rekening), sampai saat ini.
  const lini = await daftarCompany();
  const namaUtama = lini.find((c) => c.utama)?.nama ?? "lini utama";
  const [proyek, agg] = await Promise.all([
    prisma.proyek.findMany({ where: company.semua ? {} : { companyId: company.id }, orderBy: { nomor: "asc" }, include: { saldoAwal: { select: { proyekId: true } }, _count: { select: { transaksi: true, faktur: true, jurnalBaris: true } } } }),
    prisma.transaksi.groupBy({ by: ["proyekId", "arah"], where: { proyekId: { not: null }, arah: { in: ["MASUK", "KELUAR"] } }, _sum: { nominal: true }, _count: true, _max: { tanggal: true } }),
  ]);
  const sekarang = new Date();
  const hariIni = new Date(Date.UTC(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate()));
  const per = new Map<string, { masuk: number; masukN: number; masukAkhir: Date | null; keluar: number; keluarN: number; keluarAkhir: Date | null }>();
  for (const a of agg) {
    const x = per.get(a.proyekId!) ?? { masuk: 0, masukN: 0, masukAkhir: null, keluar: 0, keluarN: 0, keluarAkhir: null };
    if (a.arah === "MASUK") { x.masuk = Number(a._sum.nominal ?? 0); x.masukN = a._count; x.masukAkhir = a._max.tanggal; }
    else { x.keluar = Number(a._sum.nominal ?? 0); x.keluarN = a._count; x.keluarAkhir = a._max.tanggal; }
    per.set(a.proyekId!, x);
  }

  // Urutan awal: proyek lini utama dulu (yang sedang berjalan paling atas), proyek perorangan di bawah; selebihnya menurut nomor.
  const peringkat = (pr: (typeof proyek)[number]) => (pr.atasNama === "UTAMA" ? 0 : 10) + (pr.status.toLowerCase().includes("berjalan") ? 0 : pr.status.toLowerCase().includes("belum dibayar") ? 1 : pr.status.toLowerCase() === "done" ? 2 : 3);
  const urutAwal = [...proyek].sort((a, b) => peringkat(a) - peringkat(b) || (a.nomor ?? 9999) - (b.nomor ?? 9999));
  const baris: BarisPiutang[] = urutAwal.map((pr) => {
    const x = per.get(pr.id);
    const harga = Number(pr.harga), diterima = x?.masuk ?? 0;
    const masukan = { jenis: pr.jenis as JenisPiutang, harga, diterima };
    const piutang = sisaPiutang(masukan);
    const berjalan = pr.status.toLowerCase().includes("berjalan");
    const akhir = pr.tanggalSelesai ?? (berjalan ? hariIni : null);
    const hari = pr.tanggalMulai && akhir ? Math.max(1, Math.round((akhir.getTime() - pr.tanggalMulai.getTime()) / HARI) + 1) : null;
    return {
      id: pr.id, nama: pr.nama,
      keterangan: [pr.klien || "Tanpa klien", pr.atasNama === "UTAMA" ? namaUtama : "Perorangan"].join(" · "),
      ...statusProyek(pr.status),
      hari,
      lamaTeks: hari === null ? "-" : hari >= 60 ? `${hari} hari (±${(hari / 30.4).toFixed(1)} bln)` : `${hari} hari`,
      rentang: pr.tanggalMulai ? (pr.tanggalSelesai || berjalan ? `${tanggalPendek(pr.tanggalMulai)} – ${pr.tanggalSelesai ? tanggalPendek(pr.tanggalSelesai) : "berjalan"}` : `mulai ${tanggalPendek(pr.tanggalMulai)}`) : "",
      harga, diterima, diterimaTerakhir: x?.masukAkhir ? tanggalPendek(x.masukAkhir) : null,
      piutang, lunas: sudahLunas(masukan), jenis: pr.jenis, companyId: pr.companyId,
      bisaHapus: !pr.saldoAwal && !pr._count.transaksi && !pr._count.faktur && !pr._count.jurnalBaris,
      keluar: x?.keluar ?? 0, keluarN: x?.keluarN ?? 0, keluarTerakhir: x?.keluarAkhir ? tanggalPendek(x.keluarAkhir) : null,
    };
  });
  const jml = (f: (b: BarisPiutang) => number) => baris.reduce((t, b) => t + f(b), 0);
  const ringkas = totalPiutang(baris.map((b) => ({ jenis: b.jenis, harga: b.harga, diterima: b.diterima })));
  const belumLunas = ringkas.belumLunas;
  const opsiLini = [...lini.filter((c) => c.aktif).map((c) => ({ id: c.id, nama: c.nama })), { id: "belum", nama: "Belum ditentukan" }];

  return (
    <AppShell aktif="piutang" judul="Piutang" subjudul={`Daftar piutang ${company.nama}: proyek, penjualan, dan pengadaan; nilai, penerimaan, dan sisa piutang sampai saat ini`}>
      <nav aria-label="Lini bisnis" className="mb-4 flex flex-wrap gap-2">
        {[...lini.filter((c) => c.aktif && !c.teknis).map((c) => ({ id: c.id, nama: c.nama })), { id: "all", nama: "Gabungan" }].map((o) => (
          <Link key={o.id} href={`/piutang?company=${o.id}`} aria-current={o.id === company.id ? "page" : undefined}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold ${o.id === company.id ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface"}`}>{o.nama}</Link>
        ))}
      </nav>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile judul="Total piutang" nilai={rpBulat(ringkas.total)} nada="biru" ukuran="sedang" catatan={`${belumLunas} belum lunas${ringkas.pengadaanDikecualikan ? `, ${ringkas.pengadaanDikecualikan} pengadaan tidak dijumlahkan` : ""}`} />
        <StatTile judul="Total nilai proyek" nilai={rpBulat(jml((b) => b.harga))} nada="netral" ukuran="sedang" catatan={`${baris.length} proyek`} />
        <StatTile judul="Sudah diterima" nilai={rpBulat(jml((b) => b.diterima))} nada="hijau" ukuran="sedang" />
        <StatTile judul="Pengeluaran proyek" nilai={rpBulat(jml((b) => b.keluar))} nada="merah" ukuran="sedang" />
      </div>
      <SectionCard judul={`Daftar piutang (${baris.length})`} ikon="piutang" aksi={<TambahPiutang key={company.id} liniAwal={company.semua ? "" : company.id} lini={lini.filter((c) => c.aktif && !c.teknis).map((c) => ({ id: c.id, nama: c.nama, utama: c.utama }))} />}>
        {baris.length === 0 ? <BarisKosong pesan="Belum ada piutang." /> : <TabelPiutang baris={baris} lini={opsiLini} tampilLini={company.semua} />}
        <p className="mt-4 text-xs leading-relaxed text-ink-soft">
          Angka di sini menjumlahkan <b>semua transaksi bertanda proyek</b>, dari rekening {namaUtama} maupun perorangan, sebagai gambaran operasional.
          Sisa piutang = Nilai − Sudah diterima. Baris berjenis <b>Pengadaan</b> (sisi pembelian) tampil tetapi tidak dijumlahkan ke akun Piutang. Jenis dan lini bisa diubah langsung di tabel; perubahan ini tidak mengubah jurnal. Angka pembukuan {namaUtama} (PDP, uang muka, pendapatan, HPP) ada di tab <b>Kertas Kerja Akuntansi</b>.
        </p>
      </SectionCard>
    </AppShell>
  );
}

// Kertas Kerja Proyek: PDP, uang muka, pengakuan pendapatan dan HPP per proyek, berantai dari saldo awal (padanan tab Ringkasan Proyek V7).
async function KertasKerja({ bulanParam }: { bulanParam: string | undefined }) {
  const bulan = bulanValid(bulanParam) ?? BULAN_PENCATATAN[0];
  const baris = (await hitungProyek(prisma, await muatKonteks(prisma), bulan))
    .filter((r) => r.atasNama === "UTAMA" || r.pdpAkhir || r.umAkhir || r.biaya || r.diterima);
  const utama = await liniUtama();
  const jml = (f: "pdpAkhir" | "umAkhir" | "pendapatan" | "hpp" | "biaya" | "diterima" | "piutangBaru") => baris.reduce((t, r) => t + r[f], 0);
  const th = "text-right";
  return (
    <AppShell aktif="piutang" judul="Piutang" subjudul={`Kertas kerja ${labelBulan(bulan)}: pendapatan diakui saat tanggal selesai (BAST) terisi`}>
      <PilihBulan dasar="/piutang" bulan={bulan} params={{ tab: "kertas" }} />
      <SectionCard judul={`${baris.length} proyek`} ikon="laporan" aksi={<TambahPiutang label="Tambah proyek" liniAwal={utama.id} lini={[{ id: utama.id, nama: utama.nama, utama: true }]} />}>
        {baris.length === 0 ? <BarisKosong pesan="Belum ada proyek." /> : (
          <div className="overflow-x-auto">
            <table className="tabel-rapi w-full min-w-[1100px] text-sm">
              <thead><tr className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <th className="text-left">Proyek</th><th className="text-left">Selesai (BAST)</th><th className={th}>DPP</th><th className={th}>PDP awal</th><th className={th}>Biaya bulan ini</th>
                <th className={th}>Uang muka awal</th><th className={th}>Diterima</th><th className={th}>Pendapatan</th><th className={th}>HPP</th><th className={th}>Piutang baru</th><th className={th}>PDP akhir</th><th className={th}>Uang muka akhir</th>
              </tr></thead>
              <tbody>
                {baris.map((r) => (
                  <tr key={r.proyekId} className={`border-b border-line/60 ${r.selesai ? "bg-good-soft/40" : ""}`}>
                    <td className="max-w-[280px]">{r.nama}{r.atasNama !== "UTAMA" && <span className="ml-1 text-xs text-ink-soft">(perorangan)</span>}</td>
                    <td className="whitespace-nowrap text-xs">{r.tanggalSelesai ? formatTanggalId(r.tanggalSelesai) : "-"}</td>
                    {[r.dpp, r.pdpAwal, r.biaya, r.umAwal, r.diterima, r.pendapatan, r.hpp, r.piutangBaru, r.pdpAkhir, r.umAkhir].map((v, i) => <td key={i} className="text-right tabular-nums">{rupiah(v)}</td>)}
                  </tr>
                ))}
                <tr className="font-bold"><td colSpan={4}>Jumlah</td><td className="text-right tabular-nums">{rupiah(jml("biaya"))}</td><td></td><td className="text-right tabular-nums">{rupiah(jml("diterima"))}</td>
                  <td className="text-right tabular-nums">{rupiah(jml("pendapatan"))}</td><td className="text-right tabular-nums">{rupiah(jml("hpp"))}</td><td className="text-right tabular-nums">{rupiah(jml("piutangBaru"))}</td>
                  <td className="text-right tabular-nums">{rupiah(jml("pdpAkhir"))}</td><td className="text-right tabular-nums">{rupiah(jml("umAkhir"))}</td></tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-soft">Baris hijau = proyek diakui bulan ini. Data proyek berasal dari impor atau tombol Tambah proyek.</p>
      </SectionCard>
    </AppShell>
  );
}

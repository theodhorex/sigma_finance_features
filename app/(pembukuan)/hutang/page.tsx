import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { resolveCompany, daftarCompany, liniUtama } from "@/lib/company";
import { muatPeran } from "@/lib/peran";
import { AppShell, SectionCard, StatTile, BarisKosong } from "@/components/ui/Shell";
import PilihBulan from "@/components/PilihBulan";
import TombolSinkron from "@/components/TombolSinkron";
import { AkunProvider } from "@/components/AkunContext";
import { TambahHutang, AksiHutang } from "@/components/HutangForm";
import { BULAN_PENCATATAN, bulanDariTanggal, bulanValid, formatTanggalId, labelBulan, rentang } from "@/lib/periode";
import { daftarHutang } from "@/lib/hutang-data";
import { neracaSaldo } from "@/lib/laporan";
import { rpBulat, rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

// Menu Hutang: buku catatan hutang (akun utang pinjaman). Terisi otomatis dari transaksi yang uraiannya memuat
// kata kunci hutang (Pengaturan > Kata Kunci), ditambah catatan manual. Pinjaman menambah saldo, pembayaran menguranginya.
export default async function HalamanHutang({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const company = await resolveCompany(p.company);
  const parLini: Record<string, string> = company.utama ? {} : { company: company.id };
  const [P, utama, lini] = await Promise.all([muatPeran(prisma), liniUtama(), daftarCompany()]);
  const akunUtang = P.cari("UTANG_PINJAMAN", company.semua ? utama.id : company.id) ?? "";
  const namaLini = new Map(lini.map((c) => [c.id, c.nama]));
  const bulan = bulanValid(typeof p.bulan === "string" ? p.bulan : undefined); // null = semua bulan
  const jenis = p.jenis === "PINJAMAN" || p.jenis === "PEMBAYARAN" ? p.jenis : null;
  const [semua, saldoAwalDb, jurnal, periode, tanggalTransaksi, akun] = await Promise.all([
    daftarHutang(company.id),
    prisma.saldoAwalCompany.findMany({ where: { akunKode: akunUtang, ...(company.semua ? {} : { companyId: company.id }) } }),
    prisma.jurnal.groupBy({ by: ["periode"], where: { ...(company.semua ? {} : { companyId: company.id }), sumber: { not: "SALDO_AWAL" } } }),
    prisma.periodeCompany.findMany({ where: { companyId: company.semua ? utama.id : company.id } }),
    prisma.transaksi.groupBy({ by: ["tanggal"] }),
    prisma.akun.findMany({ where: { aktif: true }, orderBy: { kode: "asc" }, select: { kode: true, nama: true } }),
  ]);
  const saldoAwal = saldoAwalDb.reduce((t, x) => t + Number(x.saldo), 0); // positif = sisi normal akun (hutang)

  // Saldo berjalan di seluruh catatan, lalu disaring untuk tampilan.
  let berjalan = saldoAwal;
  const semuaDenganSaldo: ((typeof semua)[number] & { saldo: number })[] = [];
  for (const baris of semua) {
    berjalan += baris.jenis === "PINJAMAN" ? baris.jumlah : -baris.jumlah;
    semuaDenganSaldo.push({ ...baris, saldo: berjalan });
  }
  const tampil = semuaDenganSaldo.filter((b) => (!bulan || bulanDariTanggal(b.tanggal) === bulan) && (!jenis || b.jenis === jenis));
  const dalamLingkup = semuaDenganSaldo.filter((b) => !bulan || bulanDariTanggal(b.tanggal) === bulan);
  const pinjaman = dalamLingkup.filter((b) => b.jenis === "PINJAMAN").reduce((t, b) => t + b.jumlah, 0);
  const dibayar = dalamLingkup.filter((b) => b.jenis === "PEMBAYARAN").reduce((t, b) => t + b.jumlah, 0);
  const batas = bulan ? rentang(bulan).berikut.getTime() : Infinity;
  const sisaAkhir = semuaDenganSaldo.filter((b) => b.tanggal.getTime() < batas).at(-1)?.saldo ?? saldoAwal;

  // Sisa per pihak (sampai akhir lingkup).
  const perPihak = new Map<string, { nama: string; pinjam: number; bayar: number }>();
  for (const b of semuaDenganSaldo.filter((x) => x.tanggal.getTime() < batas)) {
    const k = b.pihak.trim().toLowerCase();
    const x = perPihak.get(k) ?? { nama: b.pihak, pinjam: 0, bayar: 0 };
    if (b.jenis === "PINJAMAN") x.pinjam += b.jumlah; else x.bayar += b.jumlah;
    perPihak.set(k, x);
  }
  const daftarPihak = [...perPihak.values()].map((x) => ({ ...x, sisa: x.pinjam - x.bayar })).sort((a, b) => b.sisa - a.sisa);
  const pihakBerutang = new Set(daftarPihak.filter((x) => x.sisa > 0.005).map((x) => x.nama.trim().toLowerCase()));
  const hariIni = new Date(); hariIni.setUTCHours(0, 0, 0, 0);

  // Pemeriksaan: saldo tabel harus sama dengan saldo akun utang di Neraca Saldo (butuh jurnal; muncul setelah Sinkron).
  const bulanAda = BULAN_PENCATATAN.filter((b) => jurnal.some((x) => x.periode === b));
  const acuan = bulan && bulanAda.includes(bulan) ? bulan : !bulan ? bulanAda[bulanAda.length - 1] : undefined;
  let selisih: number | null = null, saldoBuku = 0;
  if (acuan) {
    const b = (await neracaSaldo(acuan, company.id)).baris.find((x) => x.kode === akunUtang);
    saldoBuku = b ? b.akhirK - b.akhirD : 0;
    const batasAcuan = rentang(acuan).berikut.getTime();
    const saldoTabel = semuaDenganSaldo.filter((x) => x.tanggal.getTime() < batasAcuan).at(-1)?.saldo ?? saldoAwal;
    selisih = saldoTabel - saldoBuku;
  }

  // Bulan yang disinkronkan tombol Sinkron: bulan terbuka yang punya transaksi (atau bulan terpilih).
  const status = new Map(periode.map((x) => [x.bulan, x.status]));
  const bulanBerdata = BULAN_PENCATATAN.filter((b) => bulanAda.includes(b) || tanggalTransaksi.some((t) => t.tanggal.toISOString().slice(0, 7) === b));
  const bulanSinkron = (bulan ? [bulan] : bulanBerdata).filter((b) => status.get(b) !== "TERKUNCI").map((b) => ({ kode: b, nama: labelBulan(b) }));
  const cakupan = bulan ? labelBulan(bulan) : "semua bulan";
  const sekarang = new Date().toISOString().slice(0, 7);
  const tanggalAwal = bulan ? `${bulan}-01` : `${[...BULAN_PENCATATAN].reverse().find((b) => b <= sekarang) ?? BULAN_PENCATATAN[0]}-01`;
  const href = (j: string | null) => `/hutang?${new URLSearchParams({ ...parLini, ...(bulan ? { bulan } : {}), ...(j ? { jenis: j } : {}) }).toString()}`;
  const pil = (aktif: boolean) => `rounded-full px-3 py-1 text-xs font-semibold ${aktif ? "bg-brand text-white" : "border border-line bg-surface hover:border-brand"}`;

  return (
    <AkunProvider akun={akun}>
      <AppShell aktif="hutang" judul="Hutang" subjudul={`${company.nama}: utang pinjaman (akun ${akunUtang}), pinjaman diterima dan pembayaran, ${cakupan}`}>
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <PilihBulan dasar="/hutang" bulan={bulan ?? "semua"} params={{ ...parLini, ...(jenis ? { jenis } : {}) } as Record<string, string>} khusus={[{ nilai: "semua", label: "Semua bulan" }]} className="" />
          <TombolSinkron bulan={bulanSinkron} label={cakupan} terkunci={!!bulan && status.get(bulan) === "TERKUNCI"} />
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile judul="Pinjaman diterima" nilai={rpBulat(pinjaman)} nada="biru" ukuran="sedang" catatan={cakupan} />
          <StatTile judul="Sudah dibayar" nilai={rpBulat(dibayar)} nada="hijau" ukuran="sedang" catatan={cakupan} />
          <StatTile judul="Sisa hutang" nilai={rpBulat(sisaAkhir)} nada={sisaAkhir > 0.005 ? "merah" : "netral"} ukuran="sedang" catatan={bulan ? `akhir ${labelBulan(bulan)}` : "saat ini"} />
          <StatTile judul="Pihak berhutang" nilai={String(pihakBerutang.size)} nada="netral" ukuran="sedang" catatan={`${semua.length} catatan seluruhnya`} />
        </div>

        {daftarPihak.length > 0 && (
          <SectionCard judul="Sisa hutang per pihak" ikon="hutang">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {daftarPihak.map((x) => (
                <div key={x.nama} className="rounded-xl border border-line px-4 py-3">
                  <div className="truncate font-semibold" title={x.nama}>{x.nama}</div>
                  <div className="mt-1 flex items-baseline justify-between gap-2 text-xs text-ink-soft">
                    <span>diterima {rpBulat(x.pinjam)} · dibayar {rpBulat(x.bayar)}</span>
                    <span className={`text-sm font-bold tabular-nums ${x.sisa > 0.005 ? "text-red-600" : "text-emerald-600"}`}>{x.sisa > 0.005 ? rpBulat(x.sisa) : "Lunas"}</span>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        <div className="mt-6" />
        <SectionCard judul={`Catatan hutang (${tampil.length})`} ikon="hutang" aksi={<TambahHutang key={company.id} tanggalAwal={tanggalAwal} liniAwal={company.semua ? "" : company.id} />}>
          <div className="mb-4 flex flex-wrap gap-2">
            <Link href={href(null)} className={pil(!jenis)}>Semua jenis</Link>
            <Link href={href("PINJAMAN")} className={pil(jenis === "PINJAMAN")}>Pinjaman diterima</Link>
            <Link href={href("PEMBAYARAN")} className={pil(jenis === "PEMBAYARAN")}>Pembayaran hutang</Link>
          </div>
          {tampil.length === 0 ? (
            <BarisKosong pesan={semua.length === 0
              ? "Belum ada catatan hutang. Transaksi tercatat otomatis bila uraiannya memuat kata kunci hutang (mis. “Pinjaman”, “Pendapatan Hutang:”; atur di Pengaturan › Kata Kunci, lalu klik Sinkron), atau klik ikon + untuk input manual."
              : "Tidak ada catatan hutang pada filter ini."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="tabel-rapi w-full min-w-[1150px] text-sm">
                <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
                  {company.semua && <th className="w-[80px]">Lini</th>}<th className="w-[105px]">Tanggal</th><th>Pihak</th><th>Uraian</th><th className="w-[120px]">Jenis</th>
                  <th className="w-[140px] text-right">Pinjaman</th><th className="w-[140px] text-right">Pembayaran</th><th className="w-[150px] text-right">Saldo</th>
                  <th className="w-[110px]">Jatuh tempo</th><th className="w-[170px]">Sumber</th><th className="w-[1%] text-right">Tindakan</th>
                </tr></thead>
                <tbody>
                  {tampil.map((b) => {
                    const lewat = b.jatuhTempo && b.jatuhTempo < hariIni && pihakBerutang.has(b.pihak.trim().toLowerCase()) && b.jenis === "PINJAMAN";
                    return (
                      <tr key={`${b.sumber}-${b.id}`} className="border-b border-line/60">
                        {company.semua && <td className="text-xs">{namaLini.get(b.companyId) ?? b.companyId}</td>}
                        <td className="whitespace-nowrap tabular-nums">{formatTanggalId(b.tanggal)}</td>
                        <td className="max-w-[220px] font-medium leading-snug">{b.pihak}</td>
                        <td className="max-w-[280px] text-xs leading-snug text-ink-soft">{b.uraian}{b.catatan ? <div className="mt-0.5 text-ink">{b.catatan}</div> : null}</td>
                        <td><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${b.jenis === "PINJAMAN" ? "bg-brand-soft text-brand" : "bg-good-soft text-emerald-700"}`}>{b.jenis === "PINJAMAN" ? "Pinjaman" : "Pembayaran"}</span></td>
                        <td className="text-right font-medium tabular-nums">{b.jenis === "PINJAMAN" ? rupiah(b.jumlah) : <span className="text-ink-soft/50">-</span>}</td>
                        <td className="text-right font-medium tabular-nums">{b.jenis === "PEMBAYARAN" ? rupiah(b.jumlah) : <span className="text-ink-soft/50">-</span>}</td>
                        <td className={`text-right font-bold tabular-nums ${b.saldo > 0.005 ? "text-red-600" : "text-emerald-700"}`}>{rupiah(b.saldo)}</td>
                        <td className={`whitespace-nowrap text-xs ${lewat ? "font-bold text-red-600" : ""}`}>{b.jatuhTempo ? formatTanggalId(b.jatuhTempo) : <span className="text-ink-soft/50">-</span>}{lewat ? " (lewat)" : ""}</td>
                        <td className="text-xs leading-snug">
                          {b.sumber === "OTOMATIS"
                            ? <><span className="rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand">otomatis</span><div className="mt-1 text-ink-soft">kata kunci “{b.kata}” · {b.rekening}</div></>
                            : <><span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700">manual</span><div className="mt-1 text-ink-soft">lawan {b.akunLawan}</div></>}
                        </td>
                        <td className="whitespace-nowrap text-right">
                          {b.sumber === "MANUAL"
                            ? <AksiHutang data={{ companyId: b.companyId, id: b.id, jenis: b.jenis, tanggal: b.tanggal.toISOString().slice(0, 10), pihak: b.pihak, uraian: b.uraian, jumlah: b.jumlah, akunLawan: b.akunLawan ?? "", jatuhTempo: b.jatuhTempo ? b.jatuhTempo.toISOString().slice(0, 10) : "", catatan: b.catatan }} />
                            : <Link href={`/jurnal-umum?bulan=${bulanDariTanggal(b.tanggal)}`} className="text-xs font-semibold text-brand hover:underline">Lihat di Jurnal Umum</Link>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-ink-soft">
            <p>
              <b>Otomatis:</b> transaksi <i>Input</i> yang uraiannya memuat kata kunci hutang dicatat ke akun {akunUtang} (uang masuk = pinjaman, uang keluar = pembayaran). Kata kuncinya diatur di Pengaturan › Kata Kunci.
              Bila salah kenali, ubah keputusan atau akunnya di menu Jurnal Umum (ikon pensil). <b>Manual:</b> ikon + di atas, untuk hutang yang tidak lewat transaksi.
              {saldoAwal ? ` Saldo awal ${labelBulan(BULAN_PENCATATAN[0])}: ${rupiah(saldoAwal)}.` : ""}
            </p>
            {selisih !== null && (
              <p className={Math.abs(selisih) < 1 ? "font-semibold text-emerald-700" : "font-semibold text-amber-700"}>
                {Math.abs(selisih) < 1
                  ? `Sesuai: saldo hutang tabel sama dengan saldo akun ${akunUtang} di Neraca Saldo ${labelBulan(acuan!)} (${rupiah(saldoBuku)}).`
                  : `Selisih ${rupiah(selisih)} dengan saldo akun ${akunUtang} di Neraca Saldo ${labelBulan(acuan!)} (${rupiah(saldoBuku)}). Klik Sinkron agar jurnal mengikuti catatan terbaru.`}
              </p>
            )}
          </div>
        </SectionCard>
      </AppShell>
    </AkunProvider>
  );
}

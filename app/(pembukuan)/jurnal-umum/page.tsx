import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { resolveCompany, daftarCompany, pilihUtama } from "@/lib/company";
import { AppShell, SectionCard, StatTile, BarisKosong } from "@/components/ui/Shell";
import PilihBulan from "@/components/PilihBulan";
import FilterDropdown from "@/components/FilterDropdown";
import TombolSinkron from "@/components/TombolSinkron";
import UbahKeputusan from "@/components/UbahKeputusan";
import { AkunProvider } from "@/components/AkunContext";
import { TambahJurnalUmum, AksiJurnalUmum, type DataJurnalUmum } from "@/components/JurnalUmumForm";
import Ikon from "@/components/ui/Ikon";
import { BULAN_PENCATATAN, bulanDariTanggal, bulanValid, formatTanggalId, labelBulan, rentang } from "@/lib/periode";
import { penentuanTampil, type JenisTunggu } from "@/lib/company-engine";
import { aturanPemasukan, aturanPengeluaran } from "@/lib/aturan";
import { konteks } from "@/lib/tampil-cache";
import { rupiah } from "@/lib/format";
import type { ArahTransaksi, Keputusan, Prisma, Transaksi } from "@prisma/client";

export const dynamic = "force-dynamic";
const BATAS = 500;
const SUMBER_TRX = ["PEMASUKAN", "PENGELUARAN", "PINDAH_AKUN"];
const SUMBER: Record<string, string> = {
  PEMASUKAN: "Pemasukan", PENGELUARAN: "Pengeluaran", PINDAH_AKUN: "Pindah akun", FAKTUR_KELUARAN: "Faktur keluaran", FAKTUR_MASUKAN: "Faktur masukan",
  KOREKSI: "Manual", OTOMATIS: "Otomatis (penyusutan, sewa, dst.)", SALDO_AWAL: "Saldo awal", HUTANG: "Hutang manual",
};
const WARNA_LINI = ["bg-sky-100 text-sky-800", "bg-emerald-100 text-emerald-800", "bg-violet-100 text-violet-800", "bg-pink-100 text-pink-800", "bg-teal-100 text-teal-800"];
const TUNGGU: Record<JenisTunggu | "ALOKASI", { pil: string; sub: string; kelas: string }> = {
  REKENING_BERSAMA: { pil: "Menunggu", sub: "rekening bersama", kelas: "bg-amber-100 text-amber-800" },
  PROYEK: { pil: "Menunggu", sub: "proyek perorangan", kelas: "bg-orange-100 text-orange-800" },
  KATEGORI_BARU: { pil: "Menunggu", sub: "kategori baru", kelas: "bg-rose-100 text-rose-800" },
  TIDAK_SESUAI: { pil: "Menunggu", sub: "rekening tak sesuai", kelas: "bg-fuchsia-100 text-fuchsia-800" },
  ALOKASI: { pil: "Alokasi", sub: "dibagi antar lini", kelas: "bg-violet-100 text-violet-800" },
};

const sertakan = { baris: { orderBy: { urut: "asc" as const }, include: { akun: { select: { nama: true } } } } };
type JurnalLengkap = Prisma.JurnalGetPayload<{ include: typeof sertakan }>;
type KoreksiLengkap = Prisma.KoreksiGetPayload<{ include: { baris: true } }>;
// Satu baris tabel: transaksi SIGMA (dengan jurnalnya bila ada), jurnal tanpa transaksi, atau entri manual yang belum dijurnal.
type Entri = { kunci: string; tanggal: Date; trx?: Transaksi; jurnal: JurnalLengkap[]; tunda?: KoreksiLengkap };

// Jurnal Umum = satu tempat untuk transaksi SIGMA, keputusan mesin, review manual, jurnal yang terbentuk, dan entri manual.
// Transaksi yang mesin ragu (REVIEW) ditandai merah dan diputuskan lewat ikon pensil; entri manual dibuat lewat ikon +.
// Jurnal terbentuk atau diperbarui saat Sinkron.
export default async function HalamanJurnalUmum({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const str = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : undefined);
  const company = await resolveCompany(p.company);
  const diUtama = company.utama;
  const daftarInduk = diUtama || company.semua; // lini utama dan Gabungan = daftar induk: semua transaksi, apa pun lininya
  const parLini: Record<string, string> = diUtama ? {} : { company: company.id };
  const kAturan = await konteks();
  const idUtamaLini = kAturan.utama.id;
  const AKUN_MENUNGGU = (["TUNGGU_KELUAR", "TUNGGU_MASUK"] as const).flatMap((r) => [kAturan.P.cari(r), kAturan.P.cari(r, idUtamaLini)]).filter((x): x is string => !!x);
  const lini = company.semua ? {} : { companyId: company.id }; // jurnal dan entri manual
  const filterTrx = daftarInduk ? {} : { companyId: company.id };

  const arah = ["MASUK", "KELUAR", "PINDAH"].includes(str("arah") ?? "") ? (str("arah") as ArahTransaksi) : undefined;
  const keputusan = ["INPUT", "TIDAK_INPUT", "REVIEW", "MANUAL", "KLASIFIKASI", "COMPANY"].includes(str("keputusan") ?? "") ? str("keputusan")! : undefined;
  const sumber = str("sumber") === "manual" || str("sumber") === "otomatis" ? str("sumber")! : undefined;

  const terakhir = (await prisma.transaksi.aggregate({ _max: { tanggal: true } }))._max.tanggal;
  const sekarang = new Date().toISOString().slice(0, 7);
  const bulanBawaan = terakhir ? bulanDariTanggal(terakhir) : [...BULAN_PENCATATAN].reverse().find((b) => b <= sekarang) ?? BULAN_PENCATATAN[0];
  const semuaBulan = str("bulan") === "semua";
  const bulan = semuaBulan ? "semua" : bulanValid(str("bulan")) ?? bulanBawaan;
  const rentangTanggal = semuaBulan ? {} : { tanggal: { gte: rentang(bulan).mulai, lt: rentang(bulan).berikut } };
  const perPeriode = semuaBulan ? {} : { periode: bulan };

  // Transaksi INPUT yang kategorinya belum punya akun jatuh ke akun "Menunggu Klasifikasi" saat jurnal dibuat;
  // akun itu tidak tersimpan di baris transaksi, jadi dicari dari jurnalnya.
  const barisMenunggu = await prisma.jurnalBaris.findMany({
    where: { akunKode: { in: AKUN_MENUNGGU }, jurnal: { ...lini, sumber: { in: ["PEMASUKAN", "PENGELUARAN"] }, sumberId: { not: null } } },
    select: { jurnal: { select: { sumberId: true } } },
  });
  const idMenunggu = [...new Set(barisMenunggu.map((b) => b.jurnal.sumberId!.split(":")[0]))];

  const where: Prisma.TransaksiWhereInput = {
    ...rentangTanggal, ...filterTrx, ...(arah ? { arah } : {}),
    ...(keputusan === "COMPANY" ? { companyStatus: "TERTAHAN" } : keputusan === "MANUAL" ? { dipilihManual: true } : keputusan === "KLASIFIKASI" ? { id: { in: idMenunggu } } : keputusan ? { keputusan: keputusan as Keputusan } : {}),
  };
  const [transaksi, jurnal, manual, perluReview, menunggu, menungguCompany, kunciLini, daftarAkun, semuaLini] = await Promise.all([
    prisma.transaksi.findMany({ where, orderBy: [{ tanggal: "asc" }, { baris: "asc" }] }),
    prisma.jurnal.findMany({ where: { ...lini, ...perPeriode }, include: sertakan, orderBy: [{ tanggal: "asc" }, { nomor: "asc" }] }),
    prisma.koreksi.findMany({ where: { ...lini, ...perPeriode }, include: { baris: { orderBy: { urut: "asc" } } }, orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }] }),
    prisma.transaksi.count({ where: { keputusan: "REVIEW", arah: { in: ["MASUK", "KELUAR"] } } }),
    prisma.transaksi.count({ where: { ...filterTrx, id: { in: idMenunggu } } }),
    prisma.transaksi.count({ where: { ...rentangTanggal, companyStatus: "TERTAHAN", keputusan: { not: "INPUT" } } }),
    prisma.periodeCompany.findMany({ where: { companyId: company.semua ? idUtamaLini : company.id, status: "TERKUNCI" } }),
    prisma.akun.findMany({ where: { aktif: true }, orderBy: { kode: "asc" }, select: { kode: true, nama: true } }),
    daftarCompany(),
  ]);
  const namaLini = new Map(semuaLini.map((c) => [c.id, c.nama]));
  const warnaLini = (id: string) => (id === idUtamaLini ? "bg-brand-soft text-brand" : id === "belum" ? "bg-netral-soft text-ink" : WARNA_LINI[semuaLini.filter((c) => c.id !== pilihUtama(semuaLini)?.id).findIndex((c) => c.id === id) % WARNA_LINI.length] ?? "bg-netral-soft text-ink");

  // Gabungkan: jurnal asal transaksi menempel pada baris transaksinya (sumberId bisa bersufiks ":...").
  const jurnalTrx = new Map<string, JurnalLengkap[]>();
  const jurnalLain: JurnalLengkap[] = [];
  for (const j of jurnal) {
    if (SUMBER_TRX.includes(j.sumber) && j.sumberId) {
      const id = j.sumberId.split(":")[0];
      jurnalTrx.set(id, [...(jurnalTrx.get(id) ?? []), j]);
    } else jurnalLain.push(j);
  }
  const sudahJurnal = new Set(jurnal.filter((j) => j.sumber === "KOREKSI").map((j) => j.sumberId));
  const tunda = manual.filter((k) => !sudahJurnal.has(k.id));
  const adaFilterTrx = !!(arah || keputusan); // filter khusus transaksi: baris non-transaksi disembunyikan

  const entri: Entri[] = [
    ...transaksi.map((t) => ({ kunci: t.id, tanggal: t.tanggal, trx: t, jurnal: jurnalTrx.get(t.id) ?? [] })),
    ...(adaFilterTrx ? [] : jurnalLain.map((j) => ({ kunci: j.id, tanggal: j.tanggal, jurnal: [j] }))),
    ...(adaFilterTrx ? [] : tunda.map((k) => ({ kunci: k.id, tanggal: k.tanggal, jurnal: [], tunda: k }))),
  ]
    .filter((e: Entri) => {
      const isManual = !!e.tunda || e.jurnal.some((j) => j.sumber === "KOREKSI");
      return sumber === "manual" ? isManual : sumber === "otomatis" ? !isManual && e.jurnal.length > 0 : true;
    })
    .sort((a, b) => a.tanggal.getTime() - b.tanggal.getTime()); // urutan asal dipertahankan untuk tanggal yang sama
  const tampil = entri.slice(0, BATAS);

  const jurnalTersaring = entri.flatMap((e) => e.jurnal);
  const totalDebit = jurnalTersaring.reduce((t, j) => t + j.baris.reduce((x, b) => x + Number(b.debit), 0), 0);
  const jmlManual = jurnal.filter((j) => j.sumber === "KOREKSI").length + tunda.length;

  const trxTampil = tampil.flatMap((e) => (e.trx ? [e.trx] : []));
  // Transaksi yang lininya masih "belum": dicari tahu apa yang ditunggu (rekening bersama, proyek perorangan, kategori baru, dst.).
  const penentuan = await penentuanTampil(trxTampil.filter((t) => t.arah !== "PINDAH" && t.keputusan !== "INPUT" && t.companyId === "belum"));

  const manualPerId = new Map(manual.map((k) => [k.id, k]));
  const dataEdit = (id: string): DataJurnalUmum | null => {
    const k = manualPerId.get(id);
    if (!k || !k.baris.length) return null; // koreksi bentuk lama (migrasi) tidak diubah dari sini
    return { id: k.id, aturanId: k.aturanId ?? "", companyId: k.companyId, tanggal: k.tanggal.toISOString().slice(0, 10), uraian: k.uraian, alasan: k.alasan, baris: k.baris.map((b) => ({ akunKode: b.akunKode, debit: Number(b.debit) ? String(Number(b.debit)) : "", kredit: Number(b.kredit) ? String(Number(b.kredit)) : "", keterangan: b.keterangan ?? "" })) };
  };
  const namaAkun = new Map(daftarAkun.map((a) => [a.kode, a.nama]));

  const q = (o: Record<string, string | undefined>) => {
    const u = new URLSearchParams({ ...parLini, bulan, ...(arah ? { arah } : {}), ...(keputusan ? { keputusan } : {}), ...(sumber ? { sumber } : {}) });
    for (const [k, v] of Object.entries(o)) { if (v === undefined) u.delete(k); else u.set(k, v); }
    return `/jurnal-umum?${u.toString()}`;
  };
  const tinjau = `/jurnal-umum?${new URLSearchParams({ ...parLini, keputusan: "REVIEW", bulan: "semua" })}`;
  const cakupan = semuaBulan ? "Semua bulan" : labelBulan(bulan);
  const bulanBerjurnal = await prisma.jurnal.groupBy({ by: ["periode"] });
  const bulanSinkron = semuaBulan ? bulanBerjurnal.map((x) => x.periode).filter((b) => bulanValid(b) && !kunciLini.some((k) => k.bulan === b)).sort() : [bulan];
  const terkunci = !company.semua && !semuaBulan && kunciLini.some((x) => x.bulan === bulan);
  const pil = (aktif: boolean) => `rounded-full px-3 py-1 text-xs font-semibold ${aktif ? "bg-brand text-white" : "border border-line bg-surface hover:border-brand"}`;
  const banner = "mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-5 py-3.5 ring-1 ring-amber-200";

  return (
    <AppShell aktif="jurnal-umum" judul="Jurnal Umum" subjudul={`${company.nama}: transaksi impor, review, jurnal, dan entri manual`}>
      {perluReview > 0 && keputusan !== "REVIEW" && (
        <div className={banner}>
          <div className="flex items-center gap-3 text-sm">
            <Ikon nama="peringatan" className="h-5 w-5 shrink-0 text-amber-600" />
            <span><b>{perluReview} transaksi</b> perlu keputusan (mesin ragu). Selama belum diputuskan, bulannya belum bisa dinyatakan AMAN.</span>
          </div>
          <Link href={tinjau} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">Tinjau sekarang</Link>
        </div>
      )}
      {menunggu > 0 && keputusan !== "KLASIFIKASI" && (
        <div className={banner}>
          <div className="flex items-center gap-3 text-sm">
            <Ikon nama="peringatan" className="h-5 w-5 shrink-0 text-amber-600" />
            <span><b>{menunggu} transaksi</b> masuk akun <b>Menunggu Klasifikasi Akun Tujuan</b> ({AKUN_MENUNGGU.join(" / ")}) karena kategorinya belum punya akun. Tentukan akun yang benar lewat ikon pensil, lalu klik Sinkron.</span>
          </div>
        </div>
      )}
      {menungguCompany > 0 && keputusan !== "COMPANY" && (
        <div className={banner}>
          <div className="flex items-center gap-3 text-sm">
            <Ikon nama="peringatan" className="h-5 w-5 shrink-0 text-amber-600" />
            <span><b>{menungguCompany} transaksi</b> belum jelas lini bisnisnya (rekening bersama atau biaya bersama). Tentukan lini per kategori di menu <Link href="/pengaturan?bagian=kamus" className="font-bold text-brand underline">Pengaturan › Kamus</Link> (kolom Lini bisnis; pilih lebih dari satu lini untuk biaya bersama yang dibagi), lalu klik Sinkron. Bulannya tidak bisa dikunci sebelum ini selesai.</span>
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <PilihBulan dasar="/jurnal-umum" bulan={bulan} params={{ ...parLini, ...(arah ? { arah } : {}), ...(keputusan ? { keputusan } : {}), ...(sumber ? { sumber } : {}) }} khusus={[{ nilai: "semua", label: "Semua bulan" }]} className="" />
        <TombolSinkron bulan={bulanSinkron.map((b) => ({ kode: b, nama: labelBulan(b) }))} label={cakupan} terkunci={terkunci} />
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatTile judul="Jurnal" nilai={String(jurnalTersaring.length)} nada="biru" ukuran="sedang" catatan={`${transaksi.length} transaksi impor`} />
        <StatTile judul="Total debit (= kredit)" nilai={rupiah(totalDebit)} nada="netral" ukuran="sedang" catatan="pada daftar di bawah" />
        <StatTile judul="Entri manual" nilai={String(jmlManual)} nada={tunda.length ? "merah" : "hijau"} ukuran="sedang" catatan={tunda.length ? `${tunda.length} menunggu Sinkron` : "semua sudah dijurnal"} />
      </div>

      <SectionCard judul={`${cakupan}: ${entri.length} entri`} ikon="dokumen" aksi={<TambahJurnalUmum key={`${company.id}-${bulan}`} tanggalAwal={`${semuaBulan ? bulanBawaan : bulan}-01`} liniAwal={company.semua ? "" : company.id} />}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-2">
            <Link href={q({ sumber: undefined })} className={pil(!sumber)}>Semua</Link>
            <Link href={q({ sumber: "otomatis" })} className={pil(sumber === "otomatis")}>Hasil konversi otomatis</Link>
            <Link href={q({ sumber: "manual" })} className={pil(sumber === "manual")}>Manual</Link>
          </div>
          <FilterDropdown judul="Jenis" opsi={[{ label: "Semua jenis", href: q({ arah: undefined }), aktif: !arah }, ...(["MASUK", "KELUAR", "PINDAH"] as const).map((a) => ({ label: a, href: q({ arah: a }), aktif: arah === a }))]} />
          <FilterDropdown judul="Keputusan" opsi={[
            { label: "Semua keputusan", href: q({ keputusan: undefined }), aktif: !keputusan },
            { label: "INPUT", href: q({ keputusan: "INPUT" }), aktif: keputusan === "INPUT" },
            { label: "TIDAK INPUT", href: q({ keputusan: "TIDAK_INPUT" }), aktif: keputusan === "TIDAK_INPUT" },
            { label: `PERLU REVIEW (${perluReview})`, href: q({ keputusan: "REVIEW" }), aktif: keputusan === "REVIEW" },
            { label: "PILIHAN MANUAL", href: q({ keputusan: "MANUAL" }), aktif: keputusan === "MANUAL" },
            { label: `MENUNGGU LINI BISNIS (${menungguCompany})`, href: daftarInduk ? q({ keputusan: "COMPANY" }) : `/jurnal-umum?keputusan=COMPANY&bulan=${bulan}`, aktif: keputusan === "COMPANY" },
            { label: `MENUNGGU KLASIFIKASI AKUN TUJUAN (${menunggu})`, href: q({ keputusan: "KLASIFIKASI" }), aktif: keputusan === "KLASIFIKASI" },
          ]} />
        </div>

        <AkunProvider akun={daftarAkun}>
          {tampil.length === 0 ? <BarisKosong pesan={keputusan === "REVIEW" ? "Tidak ada transaksi yang perlu review." : keputusan === "KLASIFIKASI" ? "Tidak ada transaksi yang menunggu klasifikasi akun tujuan." : adaFilterTrx || sumber ? "Tidak ada entri pada filter ini." : "Belum ada data. Unggah data di Pengaturan › Impor Data, atau klik + untuk entri manual."} /> : (
            <div className="overflow-x-auto">
              <table className="tabel-rapi w-full min-w-[1320px] text-sm">
                <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
                  <th className="w-[100px]">Tanggal</th><th className="min-w-[220px]">Uraian</th><th className="w-[130px]">Lini</th>
                  <th className="min-w-[230px]">Akun jurnal</th><th className="w-[120px] text-right">Debit</th><th className="w-[120px] text-right">Kredit</th>
                  <th className="w-[135px]">Keputusan</th><th className="w-[200px]">Alasan</th><th className="w-[1%] text-right">Tindakan</th>
                </tr></thead>
                <tbody>
                  {tampil.map((e) => {
                    const t = e.trx;
                    const j0 = e.jurnal[0];
                    const perlu = t?.keputusan === "REVIEW";
                    const idKoreksi = e.tunda?.id ?? (j0?.sumber === "KOREKSI" ? j0.sumberId : null);
                    const edit = idKoreksi && !e.jurnal.some((j) => j.dibekukan) ? dataEdit(idKoreksi) : null;
                    // Saran mesin: bila sudah dipilih manual, keputusan tersimpan = pilihan manual, jadi saran dihitung ulang dari aturan.
                    const saranMesin = !t || t.arah === "PINDAH" ? null : !t.keputusanManual ? t.keputusan : (t.arah === "MASUK" ? aturanPemasukan : aturanPengeluaran)(kAturan, {
                      tanggal: t.tanggal, uraian: t.uraian, kategori: t.kategori, rekening: t.rekening, projectMentah: t.projectMentah, nominal: Number(t.nominal), keputusanManual: null, akunPilihan: null,
                    }).saran;
                    // Baris akun: dari jurnal; untuk entri manual yang belum disinkron, dari isian manualnya.
                    const baris = e.tunda
                      ? e.tunda.baris.map((b) => ({ id: b.id, akunKode: b.akunKode, nama: namaAkun.get(b.akunKode) ?? "", debit: Number(b.debit), kredit: Number(b.kredit), companyId: e.tunda!.companyId }))
                      : e.jurnal.flatMap((j) => j.baris.map((b) => ({ id: b.id, akunKode: b.akunKode, nama: b.akun.nama, debit: Number(b.debit), kredit: Number(b.kredit), companyId: j.companyId })));
                    const arahPil = t ? (t.arah === "MASUK" ? "bg-good-soft text-emerald-700" : t.arah === "KELUAR" ? "bg-bad-soft text-red-700" : "bg-brand-soft text-brand") : "bg-netral-soft text-ink-soft";
                    const pn = t && t.arah !== "PINDAH" && t.keputusan !== "INPUT" ? penentuan.get(t.id) : undefined;
                    const w = pn ? TUNGGU[pn.status === "ALOKASI" ? "ALOKASI" : pn.jenis ?? "REKENING_BERSAMA"] : null;
                    const idLini = t ? (t.arah === "PINDAH" ? null : t.keputusan === "INPUT" ? idUtamaLini : t.companyId) : e.tunda?.companyId ?? j0?.companyId ?? null;
                    return (
                      <tr key={e.kunci} className={`border-b border-line/60 align-top ${perlu ? "bg-bad-soft/40" : ""}`}>
                        <td className="whitespace-nowrap tabular-nums">
                          {formatTanggalId(e.tanggal)}
                          {e.jurnal.length > 0 && <div className="mt-1 text-[11px] text-ink-soft">{e.jurnal.map((j) => j.nomor).join(", ")}</div>}
                        </td>
                        <td className="leading-snug">
                          <div className="font-medium">{t?.uraian ?? e.tunda?.uraian ?? j0?.uraian}</div>
                          {t && (t.kategori || t.projectMentah) ? <div className="mt-1 text-xs text-ink-soft">{[t.kategori, t.projectMentah].filter(Boolean).join(" · ")}</div> : null}
                          {t && <div className="mt-1 text-xs text-ink-soft">{t.arah === "PINDAH" ? `${t.rekening} → ${t.rekeningKe}` : t.rekening} · Rp {rupiah(Number(t.nominal))}</div>}
                          <span className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${arahPil}`}>{t ? (t.arah === "MASUK" ? "Masuk" : t.arah === "KELUAR" ? "Keluar" : "Pindah") : SUMBER[e.tunda ? "KOREKSI" : j0.sumber] ?? j0.sumber}</span>
                        </td>
                        <td className="text-xs">
                          {w ? <div title={pn!.alasan}><span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${w.kelas}`}>{w.pil}</span><div className={`mt-1 whitespace-nowrap text-[11px] font-semibold ${w.kelas.split(" ")[1]}`}>{w.sub}</div></div>
                            : idLini ? <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${warnaLini(idLini)}`}>{namaLini.get(idLini) ?? idLini}</span>
                            : <span className="text-ink-soft/60">-</span>}
                        </td>
                        <td className="text-xs leading-snug">
                          {baris.length === 0 ? <span className="text-ink-soft/60">belum ada jurnal</span> : baris.map((b) => (
                            <div key={b.id} className={`truncate ${b.kredit > 0 ? "pl-5" : ""} ${AKUN_MENUNGGU.includes(b.akunKode) ? "font-semibold text-amber-700" : ""}`} title={`${b.akunKode} ${b.nama}`}>
                              <span className="font-mono">{b.akunKode}</span> {b.nama}{company.semua && b.companyId !== idLini ? ` (${namaLini.get(b.companyId) ?? b.companyId})` : ""}
                            </div>
                          ))}
                        </td>
                        <td className="text-right text-xs leading-snug tabular-nums">{baris.map((b) => <div key={b.id}>{b.debit > 0 ? rupiah(b.debit) : " "}</div>)}</td>
                        <td className="text-right text-xs leading-snug tabular-nums">{baris.map((b) => <div key={b.id}>{b.kredit > 0 ? rupiah(b.kredit) : " "}</div>)}</td>
                        <td>
                          {t ? (t.keputusan ? <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${t.keputusan === "INPUT" ? "bg-good-soft text-emerald-700" : perlu ? "bg-bad-soft text-red-700" : "bg-netral-soft text-ink-soft"}`}>{t.keputusan === "TIDAK_INPUT" ? "TIDAK INPUT" : perlu ? "PERLU REVIEW" : t.keputusan}</span> : <span className="text-xs text-ink-soft">belum diproses</span>)
                            : e.tunda ? <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-700">MENUNGGU SINKRON</span>
                            : <span className="text-xs text-ink-soft/60">-</span>}
                          {(t?.dipilihManual || idKoreksi) && <div className="mt-1"><span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700">manual</span></div>}
                          {e.jurnal.some((j) => j.dibekukan) && <div className="mt-1 text-[11px] text-ink-soft">terkunci</div>}
                        </td>
                        <td className="text-xs leading-snug text-ink-soft">
                          {t?.alasan ?? (idKoreksi ? manualPerId.get(idKoreksi)?.alasan : "") ?? ""}
                          {t?.alasanManual ? <div className="mt-1 text-ink">Alasan manual: {t.alasanManual}</div> : null}
                        </td>
                        <td className="whitespace-nowrap text-right">
                          {t && t.arah !== "PINDAH" ? (
                            <UbahKeputusan
                              id={t.id} arah={t.arah as "MASUK" | "KELUAR"} tanggal={formatTanggalId(t.tanggal)} uraian={t.uraian} nominal={`Rp ${rupiah(Number(t.nominal))}`} rekening={t.rekening}
                              alasanMesin={t.alasan ?? ""} saranMesin={saranMesin} keputusan={t.keputusan} keputusanManual={t.keputusanManual} akunManual={t.arah === "KELUAR" ? t.akunDebitKode : t.akunKreditKode} alasanManual={t.alasanManual} perluReview={!!perlu}
                              companyId={t.companyId} companyStatus={t.companyStatus} companyManual={t.companyManual}
                            />
                          ) : edit ? <AksiJurnalUmum data={edit} /> : <span className="text-xs text-ink-soft/60">-</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {entri.length > BATAS && <p className="mt-3 text-xs text-ink-soft">Menampilkan {BATAS} dari {entri.length}. Persempit dengan filter.</p>}
            </div>
          )}
        </AkunProvider>
        <p className="mt-4 text-xs leading-relaxed text-ink-soft">
          <b>Otomatis</b> = hasil konversi pemasukan, pengeluaran, pindah akun, faktur, hutang, penyusutan, dst. menurut aturan di Pengaturan. <b>Manual</b> = entri untuk hal di luar arus kas yang diimpor (penyesuaian, akrual).
          Waspada ganda: jangan mencatat manual sesuatu yang sudah ada di daftar otomatis. Bulan terkunci membekukan semua jurnalnya, termasuk entri manual.
        </p>
      </SectionCard>
    </AppShell>
  );
}

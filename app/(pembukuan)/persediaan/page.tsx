import Link from "next/link";
import Form from "next/form";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { resolveCompany, liniAktif } from "@/lib/company";
import { AppShell, SectionCard, StatTile, BarisKosong } from "@/components/ui/Shell";
import UnggahPersediaan from "@/components/UnggahPersediaan";
import { TambahBarang, AksiBarang } from "@/components/FormBarang";
import { angkaInput } from "@/lib/format";
import { MEDAN } from "@/lib/persediaan-impor";
import { hitungHpp } from "@/lib/persediaan";
import { barisStok, saringBaris, SARING, type Saring } from "@/lib/persediaan-tabel";
import { labelBulan, tanggalPendek } from "@/lib/periode";
import { rpBulat, rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

// Persediaan dan HPP untuk lini yang fitur Persediaannya aktif: produk, resep (BoM), nota pembelian, penjualan, stok dan HPP rata-rata tertimbang (tanpa stock opname).
export default async function HalamanPersediaan({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const company = await resolveCompany(p.company);
  const pemakai = (await liniAktif()).filter((c) => c.fiturPersediaan);
  const nm = (id: string) => pemakai.find((c) => c.id === id)?.nama ?? id;
  const jumlah = new Map((await prisma.produk.groupBy({ by: ["companyId"], _count: true })).map((x) => [x.companyId, x._count]));
  if (!company.semua && !pemakai.some((c) => c.id === company.id)) {
    // Lini yang sedang dipilih tidak memakai Persediaan: buka lini pemakai yang sudah punya barang.
    const tujuan = pemakai.find((c) => jumlah.get(c.id)) ?? pemakai[0];
    if (tujuan) redirect(`/persediaan?company=${tujuan.id}`);
    return (
      <AppShell aktif="persediaan" judul="Persediaan" subjudul="Produk, nota pembelian, penjualan, stok, dan HPP">
        <BarisKosong pesan="Belum ada lini yang memakai Persediaan. Aktifkan di Pengaturan › Lini Bisnis & Rekening." />
      </AppShell>
    );
  }
  const pilihanLini = [...pemakai.map((c) => ({ id: c.id, nama: c.nama, n: jumlah.get(c.id) ?? 0 })), { id: "all", nama: "Gabungan", n: pemakai.reduce((t, c) => t + (jumlah.get(c.id) ?? 0), 0) }];
  const ids = company.semua ? pemakai.map((c) => c.id) : [company.id];
  const hasil = await Promise.all(ids.map(async (id) => ({ id, h: await hitungHpp(prisma, id) })));
  const peringatan = hasil.flatMap((x) => x.h.peringatan.map((t) => `${nm(x.id)}: ${t}`));
  const hppBulan = new Map<string, number>();
  for (const x of hasil) for (const [b, v] of Object.entries(x.h.hppBulan)) hppBulan.set(b, (hppBulan.get(b) ?? 0) + v);
  const [nota, jual, produk] = await Promise.all([
    prisma.notaPembelian.findMany({ where: { companyId: { in: ids } }, orderBy: { tanggal: "desc" }, take: 50, include: { transaksi: { select: { uraian: true } }, _count: { select: { baris: true } } } }),
    prisma.penjualanBaris.findMany({ where: { companyId: { in: ids } }, orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }], take: 50, include: { produk: { select: { nama: true } } } }),
    prisma.produk.findMany({ where: { companyId: { in: ids } }, orderBy: [{ nama: "asc" }, { sku: "asc" }] }),
  ]);
  const persen = await prisma.ketetapanLini.findMany({ where: { kunci: "persen_hpp", companyId: { in: ids } } });
  const stok = barisStok(produk, hasil.flatMap((x) => x.h.stok), new Map(persen.map((x) => [x.companyId, Number(x.nilai)])));
  const dihitung = stok.filter((s) => !s.induk);
  const nilaiStok = dihitung.reduce((t, s) => t + (s.nilai ?? 0), 0);
  const tanpaHpp = dihitung.filter((s) => s.stok > 0 && s.hpp === null).length;
  const nilaiAsumsi = dihitung.reduce((t, s) => t + (s.asumsi ? s.nilai ?? 0 : 0), 0);
  const indukBerstok = stok.filter((s) => s.induk && s.stok > 0).length;
  const stokPer = produk.reduce<Date | null>((t, x) => (x.stokPer && (!t || x.stokPer > t) ? x.stokPer : t), null);

  const satu = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const cari = satu(p.q);
  const saring = (satu(p.saring) in SARING ? satu(p.saring) : "semua") as Saring;
  const tersaring = saringBaris(stok, cari, saring);
  const PER = 50;
  const jmlHal = Math.max(1, Math.ceil(tersaring.length / PER));
  const hal = Math.min(Math.max(1, Math.floor(Number(satu(p.hal))) || 1), jmlHal);
  const tampil = tersaring.slice((hal - 1) * PER, hal * PER);
  // Isian formulir ubah memakai data asli produk (bukan HPP asumsi atau stok hitungan).
  const asli = new Map(produk.map((x) => [x.id, x]));
  const num = (v: { toString(): string } | null) => (v === null ? "" : angkaInput(Number(v)));
  const isian = (id: string) => {
    const x = asli.get(id)!;
    return { companyId: x.companyId, sku: x.sku, nama: x.nama, varian: x.varian ?? "", kategori: x.kategori ?? "", hargaJual: num(x.hargaJual), hpp: num(x.hpp), stok: num(x.stok), satuan: x.satuan, pemasok: x.pemasok ?? "", lokasi: x.lokasi ?? "" };
  };
  const tautan = (h: number) => `/persediaan?${new URLSearchParams({ company: company.id, q: cari, saring, hal: String(h) })}`;
  const hppTotal = [...hppBulan.values()].reduce((t, v) => t + v, 0);
  const belumCocok = nota.filter((n) => !n.transaksiId).length;
  const tanpaProduk = jual.filter((j) => !j.produkId).length;
  const tebal = "text-left text-xs uppercase tracking-wide text-ink-soft";

  return (
    <AppShell aktif="persediaan" judul="Persediaan" subjudul={`Harga jual, HPP, dan stok barang, ${company.nama}`}>
      <nav aria-label="Lini bisnis" className="mb-4 flex flex-wrap gap-2">
        {pilihanLini.map((o) => (
          <Link key={o.id} href={`/persediaan?company=${o.id}`} aria-current={o.id === company.id ? "page" : undefined}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold ${o.id === company.id ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface"}`}>
            {o.nama} <span className="font-normal text-ink-soft">({o.n.toLocaleString("id-ID")} barang)</span>
          </Link>
        ))}
      </nav>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile judul="Produk" nilai={String(produk.length)} nada="netral" ukuran="sedang" catatan={company.nama} />
        <StatTile judul="Nilai stok (stok × HPP)" nilai={rpBulat(nilaiStok)} nada="biru" ukuran="sedang" catatan={[nilaiAsumsi ? `termasuk asumsi ${rpBulat(nilaiAsumsi)}` : "", tanpaHpp ? `${tanpaHpp} produk berstok belum ber-HPP` : ""].filter(Boolean).join("; ") || "estimasi, belum masuk Neraca"} />
        <StatTile judul="HPP seluruh periode" nilai={rpBulat(hppTotal)} nada="netral" ukuran="sedang" catatan={`${hppBulan.size} bulan`} />
        <StatTile judul="Nota belum cocok transaksi" nilai={String(belumCocok)} nada={belumCocok ? "merah" : "hijau"} ukuran="sedang" catatan="nominal dan tanggal harus cocok" />
      </div>

      <SectionCard judul="Unggah data" ikon="unggah"><UnggahPersediaan key={company.id} medan={MEDAN} liniAwal={company.semua ? undefined : company.id} /></SectionCard>

      {(peringatan.length > 0 || tanpaProduk > 0) && (
        <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <b>Perlu diperiksa:</b>
          <ul className="mt-1 list-disc pl-5">{peringatan.slice(0, 15).map((t, i) => <li key={i}>{t}</li>)}{tanpaProduk > 0 && <li>{tanpaProduk} baris penjualan terbaru memakai SKU yang belum ada di Produk (HPP belum dihitung).</li>}</ul>
        </div>
      )}

      <div className="mt-6" />
      <SectionCard judul={`Daftar persediaan barang (${tersaring.length}${tersaring.length !== stok.length ? ` dari ${stok.length}` : ""})`} ikon="aset" aksi={<TambahBarang key={company.id} liniAwal={company.semua ? "" : company.id} lini={pemakai.map((c) => ({ id: c.id, nama: c.nama }))} />}>
        {stok.length === 0 ? <BarisKosong pesan="Belum ada produk. Unggah berkas Produk (SKU, Nama, Harga jual, HPP, Stok, dan seterusnya)." /> : (
          <>
            <Form action="/persediaan" className="mb-3 flex flex-wrap gap-2 text-sm">
              <input type="hidden" name="company" value={company.id} />
              <input name="q" defaultValue={cari} placeholder="Cari SKU, nama, kategori, pemasok, rak" aria-label="Cari persediaan" className="w-full rounded-lg sm:w-72 border border-line bg-surface px-3 py-2" />
              <select aria-label="Saring stok" name="saring" defaultValue={saring} className="rounded-lg border border-line bg-surface px-3 py-2">
                {Object.entries(SARING).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button className="rounded-lg bg-brand px-4 py-2 font-semibold text-white">Cari</button>
            </Form>
            <p className="mb-2 text-xs text-ink-soft">
              {stokPer ? `Stok katalog per unggahan ${tanggalPendek(stokPer)}.` : "Stok dihitung dari nota dikurangi penjualan."}
              {indukBerstok > 0 && ` ${indukBerstok} induk varian yang punya stok tidak ikut dijumlahkan.`}
              {" "}<Link className="text-brand underline" href="/pengaturan?bagian=hpp">Atur asumsi HPP</Link>
            </p>
            <div className="overflow-x-auto"><table className="tabel-rapi w-full text-sm">
              <thead><tr className={tebal}><th>SKU</th><th>Nama barang</th>{company.semua && <th>Lini</th>}<th>Kategori</th><th className="text-right">Harga jual</th><th className="text-right">HPP</th><th className="text-right">Margin</th><th className="text-right">Stok</th><th className="text-right">Nilai stok</th><th>Pemasok</th><th>Rak</th><th></th></tr></thead>
              <tbody>{tampil.map((s) => (
                <tr key={s.id} className="border-b border-line/60 align-top">
                  <td className="whitespace-nowrap font-medium">{s.sku}</td>
                  <td className="min-w-64">{s.nama}{(s.varian || s.induk) && <div className="text-xs text-ink-soft">{s.induk && "Induk varian. "}{s.varian}</div>}</td>
                  {company.semua && <td>{nm(s.company)}</td>}
                  <td>{s.kategori ?? "-"}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{s.hargaJual === null ? "-" : rupiah(s.hargaJual)}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{s.hpp === null ? "-" : rupiah(s.hpp)}{s.asumsi && <div className="text-xs font-semibold text-amber-700">asumsi</div>}</td>
                  <td className={`whitespace-nowrap text-right tabular-nums ${(s.margin ?? 0) < 0 ? "text-red-600" : ""}`}>{s.margin === null ? "-" : <>{rupiah(s.margin)}<div className="text-xs">{s.marginPersen!.toFixed(1).replace(".", ",")}%</div></>}</td>
                  <td className={`whitespace-nowrap text-right tabular-nums ${s.stok < 0 ? "font-bold text-red-600" : ""}`}>{s.stok.toLocaleString("id-ID")} {s.satuan}{s.stokBuku !== null && <div className="text-xs text-ink-soft">buku: {s.stokBuku.toLocaleString("id-ID")}</div>}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{s.nilai === null || s.induk ? "-" : rupiah(s.nilai)}</td>
                  <td className="max-w-48 truncate" title={s.pemasok ?? ""}>{s.pemasok?.replaceAll("||", ", ") ?? "-"}</td>
                  <td className="whitespace-nowrap">{s.lokasi ?? "-"}</td>
                  <td className="whitespace-nowrap text-right"><AksiBarang id={s.id} data={isian(s.id)} /></td>
                </tr>
              ))}</tbody></table></div>
            {tampil.length === 0 && <BarisKosong pesan="Tidak ada produk yang cocok." />}
            <div className="mt-3 flex items-center gap-4 text-sm">
              {hal > 1 && <Link className="text-brand underline" href={tautan(hal - 1)}>‹ Sebelumnya</Link>}
              <span className="text-ink-soft">Halaman {hal} dari {jmlHal}</span>
              {hal < jmlHal && <Link className="text-brand underline" href={tautan(hal + 1)}>Berikutnya ›</Link>}
            </div>
          </>
        )}
      </SectionCard>

      <div className="mt-6" />
      <SectionCard judul="HPP per bulan" ikon="laporan">
        {hppBulan.size === 0 ? <BarisKosong pesan="Belum ada penjualan yang cocok dengan produk." /> : (
          <table className="tabel-rapi w-full max-w-md text-sm"><thead><tr className={tebal}><th>Bulan</th><th className="text-right">HPP</th></tr></thead>
            <tbody>{[...hppBulan.entries()].sort().map(([b, v]) => <tr key={b} className="border-b border-line/60"><td>{labelBulan(b)}</td><td className="text-right tabular-nums">{rupiah(v)}</td></tr>)}</tbody></table>
        )}
      </SectionCard>

      <div className="mt-6" />
      <SectionCard judul={`Nota pembelian (${nota.length} terbaru)`} ikon="faktur">
        {nota.length === 0 ? <BarisKosong pesan="Belum ada nota." /> : (
          <div className="overflow-x-auto"><table className="tabel-rapi w-full text-sm">
            <thead><tr className={tebal}><th>Tanggal</th><th>No Nota</th><th>Pemasok</th><th className="text-right">Baris</th><th className="text-right">Total</th><th>Transaksi</th></tr></thead>
            <tbody>{nota.map((n) => (
              <tr key={n.id} className="border-b border-line/60"><td className="whitespace-nowrap">{tanggalPendek(n.tanggal)}</td><td>{n.nomor}</td><td>{n.pemasok ?? "-"}</td><td className="text-right">{n._count.baris}</td><td className="text-right tabular-nums">{rupiah(Number(n.totalNota))}</td>
                <td className="text-xs">{n.transaksi ? <span className="text-emerald-700">{n.transaksi.uraian.slice(0, 60)}</span> : <span className="font-semibold text-red-600">belum cocok</span>}</td></tr>
            ))}</tbody></table></div>
        )}
      </SectionCard>

      <div className="mt-6" />
      <SectionCard judul={`Penjualan (${jual.length} terbaru)`} ikon="transaksi">
        {jual.length === 0 ? <BarisKosong pesan="Belum ada data penjualan." /> : (
          <div className="overflow-x-auto"><table className="tabel-rapi w-full text-sm">
            <thead><tr className={tebal}><th>Tanggal</th><th>No Pesanan</th><th>Channel</th><th>SKU</th><th>Produk</th><th className="text-right">Qty</th><th className="text-right">Jumlah</th></tr></thead>
            <tbody>{jual.map((j) => (
              <tr key={j.id} className="border-b border-line/60"><td className="whitespace-nowrap">{tanggalPendek(j.tanggal)}</td><td>{j.noPesanan ?? "-"}</td><td>{j.channel ?? "-"}</td><td className={j.produkId ? "" : "font-semibold text-red-600"}>{j.skuMentah}</td><td>{j.produk?.nama ?? j.namaMentah ?? "-"}</td><td className="text-right">{Number(j.qty)}</td><td className="text-right tabular-nums">{rupiah(Number(j.jumlah))}</td></tr>
            ))}</tbody></table></div>
        )}
      </SectionCard>
    </AppShell>
  );
}

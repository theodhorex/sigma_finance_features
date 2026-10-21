import React from "react";
import { formatDate, formatRupiah } from "@/lib/format";
import type { KasBerjalanResult } from "@/lib/types/aset";
import { describePeriod } from "@/app/components/periodHelpers";
import ListSummaryCards from "@/app/components/list/ListSummaryCards";
import ListPagination from "@/app/components/list/ListPagination";
import ListTableWrap from "@/app/components/list/ListTableWrap";
import SaldoKasAwalCard from "@/app/components/SaldoKasAwalCard";
import KasBerjalanFilters from "./KasBerjalanFilters";

interface Props {
  data: KasBerjalanResult;
  searchParams: {
    year?: number;
    month?: number; // 1-12
    type?: string;
    akun?: string;
    q?: string;
    page?: number;
  };
  basePath: string;
}

export default function KasBerjalanView({ data, searchParams, basePath }: Props) {
  const { meta, options } = data;

  const cards = [
    {
      title: "Saldo Kas Berjalan (Net)",
      amount: meta.netKas,
      sub: "Posisi likuiditas kas aktif saat ini",
      textCls: meta.netKas >= 0 ? "text-ok" : "text-danger",
    },
    {
      title: "Total Kas Masuk",
      amount: meta.totalMasuk,
      sub: `${meta.countMasuk.toLocaleString("id-ID")} transaksi penerimaan kas`,
      textCls: "text-ok",
    },
    {
      title: "Total Kas Keluar",
      amount: meta.totalKeluar,
      sub: `${meta.countKeluar.toLocaleString("id-ID")} transaksi pengeluaran`,
      textCls: "text-danger",
    },
    {
      title: "Mutasi Kas Internal",
      amount: meta.totalMutasi,
      sub: `${meta.countMutasi.toLocaleString("id-ID")} kali pergeseran saldo antar rekening`,
      textCls: "text-warning",
    },
  ];

  const isEmpty = data.data.length === 0;
  const periodLabel = describePeriod(searchParams.month, searchParams.year);

  return (
    <div className="space-y-6">
      {/* ── Page Header dengan Keterangan Ringkas ─────────────── */}
      <header className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Pilar Aset
          </span>
          <span className="inline-flex items-center rounded-md border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-mono text-muted">
            Saldo Normal: DEBIT
          </span>
          <span className="inline-flex items-center rounded-md border border-info/20 bg-info/10 px-2 py-0.5 text-[11px] font-medium text-info">
            Akun Sistem
          </span>
          <span className="inline-flex items-center rounded-md border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-fg">
            Periode: {periodLabel}
          </span>
        </div>
        <p className="text-xs text-muted">
          Buku kas berjalan aset lancar: penerimaan pemasukan, pengeluaran operasional, dan mutasi kas · Periode: {periodLabel}
        </p>
        <details className="text-xs text-muted cursor-pointer">
          <summary className="font-medium text-fg hover:underline">
            Penjelasan perhitungan
          </summary>
          <p className="mt-1 leading-relaxed">
            Angka pada halaman ini dihitung langsung dari tabel sumber pemasukan, pengeluaran, dan pindah akun sesuai filter periode yang dipilih. Untuk mencocokkan saldo kas berjalan dengan laporan Neraca pada bulan dan tahun tertentu, pilih filter bulan dan tahun yang sama karena laporan Neraca menjumlahkan jurnal sampai akhir bulan terpilih.
          </p>
        </details>
      </header>

      {/* ── 4 Kartu Ringkasan ─────────────────────────────────── */}
      <ListSummaryCards
        cards={cards}
        ariaLabel="Ringkasan arus kas berjalan"
        gridCols="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      />

      {/* ── Saldo Kas Awal (dipindah dari halaman Inventaris) ───── */}
      <SaldoKasAwalCard />

      {/* ── Filter Bar, Pills Tipe & Pencarian ───────────────── */}
      <KasBerjalanFilters
        month={searchParams.month}
        year={searchParams.year}
        type={searchParams.type ?? "ALL"}
        akun={searchParams.akun ?? ""}
        q={searchParams.q ?? ""}
        accounts={options.accounts}
        counts={{
          total: meta.total,
          countMasuk: meta.countMasuk,
          countKeluar: meta.countKeluar,
          countMutasi: meta.countMutasi,
        }}
        basePath={basePath}
      />

      {/* ── Tabel Kas Berjalan & Paginasi ─────────────────────── */}
      <section
        aria-labelledby="tabel-kas-heading"
        className="card overflow-hidden"
      >
        <div className="card-head">
          <div>
            <h2 id="tabel-kas-heading" className="card-title">
              Buku Kas Berjalan (Aset Lancar)
              <span className="font-normal text-muted ml-1.5">
                · Periode: {periodLabel}
              </span>
              {searchParams.akun && (
                <span className="font-normal text-muted ml-1.5">
                  · Akun: {searchParams.akun}
                </span>
              )}
            </h2>
            <p className="card-sub">
              Daftar kronologis mutasi kas masuk, kas keluar, dan saldo berjalan
            </p>
          </div>
          <span className="text-xs text-muted">
            {meta.total.toLocaleString("id-ID")} transaksi tercatat
          </span>
        </div>

        <ListTableWrap
          ariaLabel="Tabel rincian kas berjalan"
          isEmpty={isEmpty}
          emptyProps={{
            title: "Belum ada transaksi kas",
            description: "Tidak ada transaksi kas yang cocok dengan filter yang dipilih.",
          }}
        >
          <colgroup>
            <col className="w-24 sm:w-28" />
            <col />
            <col className="hidden md:table-column md:w-32" />
            <col className="hidden sm:table-column sm:w-24" />
            <col className="hidden sm:table-column sm:w-28 xl:w-32" />
            <col className="hidden sm:table-column sm:w-28 xl:w-32" />
            <col className="w-24 sm:hidden" />
            <col className="w-24 sm:w-32" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Tanggal</th>
              <th scope="col">Deskripsi</th>
              <th scope="col" className="hidden md:table-cell">
                Akun
              </th>
              <th scope="col" className="hidden sm:table-cell text-center">
                Tipe
              </th>
              <th scope="col" className="hidden sm:table-cell num">
                Kas Masuk (+)
              </th>
              <th scope="col" className="hidden sm:table-cell num">
                Kas Keluar (-)
              </th>
              <th scope="col" className="sm:hidden num">
                Mutasi
              </th>
              <th scope="col" className="num">
                Saldo Berjalan
              </th>
            </tr>
          </thead>
          <tbody>
            {data.data.map((r) => {
              const netMutation = r.nominalMasuk - r.nominalKeluar;
              return (
                <tr key={r.id}>
                  {/* Tanggal */}
                  <td className="whitespace-nowrap text-xs text-muted">
                    {formatDate(r.tanggal)}
                  </td>

                  {/* Deskripsi */}
                  <td className="truncate text-xs font-medium text-fg" title={r.deskripsi}>
                    <p className="truncate">{r.deskripsi}</p>
                    {r.catatan && (
                      <p className="truncate text-[11px] text-muted font-normal mt-0.5" title={r.catatan}>
                        {r.catatan}
                      </p>
                    )}
                    {r.mataUang && r.mataUang.toUpperCase() === "USD" && (
                      <span className="inline-block mt-0.5 rounded border border-info/20 bg-info/10 px-1.5 py-0.2 font-mono text-[10px] text-info">
                        USD {r.nominalAsli}
                      </span>
                    )}
                  </td>

                  {/* Akun (md+) */}
                  <td className="hidden md:table-cell whitespace-nowrap text-xs">
                    <span className="inline-flex items-center rounded border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-mono text-muted">
                      {r.akun || "—"}
                    </span>
                  </td>

                  {/* Tipe (sm+) */}
                  <td className="hidden sm:table-cell whitespace-nowrap text-center text-xs">
                    {r.tipe === "MASUK" && (
                      <span className="inline-flex items-center rounded border border-ok/20 bg-ok/10 px-2 py-0.5 text-[10px] font-semibold text-ok">
                        Masuk
                      </span>
                    )}
                    {r.tipe === "KELUAR" && (
                      <span className="inline-flex items-center rounded border border-danger/20 bg-danger/10 px-2 py-0.5 text-[10px] font-semibold text-danger">
                        Keluar
                      </span>
                    )}
                    {r.tipe === "MUTASI" && (
                      <span className="inline-flex items-center rounded border border-warning/20 bg-warning/10 px-2 py-0.5 text-[10px] font-semibold text-warning">
                        Mutasi
                      </span>
                    )}
                  </td>

                  {/* Kas Masuk (+) sm+ */}
                  <td className="hidden sm:table-cell num whitespace-nowrap text-xs font-mono">
                    {r.nominalMasuk > 0 ? (
                      <span className="text-ok font-semibold">
                        +{formatRupiah(r.nominalMasuk)}
                      </span>
                    ) : (
                      <span className="text-muted/60">—</span>
                    )}
                  </td>

                  {/* Kas Keluar (-) sm+ */}
                  <td className="hidden sm:table-cell num whitespace-nowrap text-xs font-mono">
                    {r.nominalKeluar > 0 ? (
                      <span className="text-danger font-semibold">
                        -{formatRupiah(r.nominalKeluar)}
                      </span>
                    ) : (
                      <span className="text-muted/60">—</span>
                    )}
                  </td>

                  {/* Mobile Mutasi (< sm) */}
                  <td className="sm:hidden num whitespace-nowrap text-xs font-mono">
                    {netMutation > 0 ? (
                      <span className="text-ok font-semibold">
                        +{formatRupiah(netMutation)}
                      </span>
                    ) : netMutation < 0 ? (
                      <span className="text-danger font-semibold">
                        -{formatRupiah(Math.abs(netMutation))}
                      </span>
                    ) : (
                      <span className="text-muted/60">—</span>
                    )}
                  </td>

                  {/* Saldo Berjalan */}
                  <td className="num whitespace-nowrap text-xs font-mono font-bold">
                    <span
                      className={
                        (r.saldoBerjalan ?? 0) >= 0 ? "text-fg" : "text-danger"
                      }
                    >
                      {r.saldoBerjalan !== undefined
                        ? formatRupiah(r.saldoBerjalan)
                        : "—"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </ListTableWrap>

        <ListPagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          basePath={basePath}
          params={{
            year: searchParams.year,
            month: searchParams.month,
            type: searchParams.type !== "ALL" ? searchParams.type : undefined,
            akun: searchParams.akun || undefined,
            q: searchParams.q || undefined,
          }}
          itemLabel="transaksi kas"
          ariaLabel="Paginasi kas berjalan"
        />
      </section>
    </div>
  );
}

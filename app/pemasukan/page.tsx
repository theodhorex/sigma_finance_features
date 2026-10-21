import { Suspense } from "react";
import { connection } from "next/server";
import { MONTH_NAMES } from "@/lib/format";
import { getPemasukanList } from "@/lib/api";
import { Card } from "@/app/components/ui/Card";
import { Pagination } from "@/app/components/ui/Pagination";
import ListSkeleton from "@/app/components/list/ListSkeleton";
import ListFilterBar from "@/app/components/list/ListFilterBar";
import { getSingleParam, buildTransactionListUrl } from "@/app/components/list/helpers";
import PemasukanSummaryCards from "./PemasukanSummaryCards";
import PemasukanTable from "./PemasukanTable";

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function PemasukanSkeleton() {
  return <ListSkeleton ariaLabel="Memuat data pemasukan" cardCount={3} cardCols="sm:grid-cols-3" />;
}

async function PemasukanContent({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  await connection();

  const now = new Date();
  const rawMonth = getSingleParam(sp.month);
  const rawYear = getSingleParam(sp.year);
  const month = rawMonth ? Math.min(12, Math.max(1, Number(rawMonth) || now.getMonth() + 1)) : now.getMonth() + 1;
  const year = rawYear ? Number(rawYear) || now.getFullYear() : now.getFullYear();
  const page = Math.max(1, Number(getSingleParam(sp.page)) || 1);
  const limit = Math.min(100, Math.max(1, Number(getSingleParam(sp.limit)) || 25));
  const q = getSingleParam(sp.q) ?? "";
  const liniBisnis = getSingleParam(sp.liniBisnis) ?? "";
  const akunTujuan = getSingleParam(sp.akunTujuan) ?? "";
  const mataUang = getSingleParam(sp.mataUang) ?? "";

  const queryParams = {
    month,
    year,
    page,
    limit,
    q: q || undefined,
    liniBisnis: liniBisnis || undefined,
    akunTujuan: akunTujuan || undefined,
    mataUang: mataUang || undefined,
  };

  const data = await getPemasukanList(queryParams);
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  return (
    <div className="space-y-4">
      {/* Bilah kerja: Kepala judul & deskripsi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="tabel-pemasukan-heading" className="card-title">
            Transaksi Pemasukan — {monthLabel}
          </h2>
          <p className="card-sub">
            Rincian uang masuk, tagihan, dan status pelunasan invoice
          </p>
        </div>
      </div>

      {/* Ringkasan Angka Padat Satu Baris */}
      <PemasukanSummaryCards meta={data.meta} />

      {/* Filter Bar & Search Bersama */}
      <ListFilterBar
        basePath="/pemasukan"
        ariaLabel="Filter Pemasukan"
        month={month}
        year={year}
        filters={[
          {
            key: "liniBisnis",
            label: "Filter Lini Bisnis",
            value: liniBisnis,
            options: data.options.liniBisnis,
            placeholder: "Semua Lini Bisnis",
            activeClass: "border-ok text-ok font-semibold",
            minWidth: "min-w-[160px]",
          },
          {
            key: "akunTujuan",
            label: "Filter Akun Tujuan",
            value: akunTujuan,
            options: data.options.akunTujuan,
            placeholder: "Semua Akun Tujuan",
            activeClass: "border-info text-info font-semibold",
            minWidth: "min-w-[150px]",
          },
          {
            key: "mataUang",
            label: "Filter Mata Uang",
            value: mataUang,
            options: data.options.mataUang,
            placeholder: "Semua Mata Uang",
            activeClass: "border-warn text-warn font-semibold",
            minWidth: "min-w-[130px]",
          },
        ]}
        search={{
          id: "search-keterangan",
          label: "Cari transaksi keterangan",
          placeholder: "Cari keterangan...",
          value: q,
          suggestUrl: "/api/pemasukan",
          listboxId: "pemasukan-suggest-list",
        }}
        totalFound={data.meta.total}
        itemLabel="transaksi"
      />

      {/* Tabel & Paginasi Bersama */}
      <Card className="overflow-hidden">
        <PemasukanTable rows={data.rows} monthLabel={monthLabel} />

        <Pagination
          currentPage={data.meta.page}
          totalPages={data.meta.totalPages}
          totalItems={data.meta.total}
          itemLabel="transaksi"
          accessibleLabel="Paginasi tabel pemasukan"
          createPageUrl={(targetPage) =>
            buildTransactionListUrl("/pemasukan", {
              ...queryParams,
              page: targetPage,
            })
          }
        />
      </Card>
    </div>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<PemasukanSkeleton />}>
      <PemasukanContent searchParams={searchParams} />
    </Suspense>
  );
}

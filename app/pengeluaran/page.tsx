import { Suspense } from "react";
import { connection } from "next/server";
import { MONTH_NAMES } from "@/lib/format";
import { getPengeluaranList } from "@/lib/api";
import { Card } from "@/app/components/ui/Card";
import { Pagination } from "@/app/components/ui/Pagination";
import ListSkeleton from "@/app/components/list/ListSkeleton";
import ListFilterBar from "@/app/components/list/ListFilterBar";
import { getSingleParam, buildTransactionListUrl } from "@/app/components/list/helpers";
import PengeluaranSummaryCards from "./PengeluaranSummaryCards";
import PengeluaranTable from "./PengeluaranTable";

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function PengeluaranSkeleton() {
  return <ListSkeleton ariaLabel="Memuat data pengeluaran" cardCount={2} cardCols="sm:grid-cols-2" />;
}

async function PengeluaranContent({ searchParams }: { searchParams: SP }) {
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
  const kategori = getSingleParam(sp.kategori) ?? "";
  const sumberAkun = getSingleParam(sp.sumberAkun) ?? "";
  const mataUang = getSingleParam(sp.mataUang) ?? "";

  const queryParams = {
    month,
    year,
    page,
    limit,
    q: q || undefined,
    kategori: kategori || undefined,
    sumberAkun: sumberAkun || undefined,
    mataUang: mataUang || undefined,
  };

  const data = await getPengeluaranList(queryParams);
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  return (
    <div className="space-y-4">
      {/* Bilah kerja: Kepala judul & deskripsi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="tabel-pengeluaran-heading" className="card-title">
            Transaksi Pengeluaran — {monthLabel}
          </h2>
          <p className="card-sub">
            Rincian seluruh transaksi pengeluaran dan beban operasional
          </p>
        </div>
      </div>

      {/* Ringkasan Angka Padat Satu Baris */}
      <PengeluaranSummaryCards meta={data.meta} />

      {/* Filter Bar & Search Bersama */}
      <ListFilterBar
        basePath="/pengeluaran"
        ariaLabel="Filter Pengeluaran"
        month={month}
        year={year}
        filters={[
          {
            key: "kategori",
            label: "Filter Kategori",
            value: kategori,
            options: data.options.kategori,
            placeholder: "Semua Kategori",
            activeClass: "border-bad text-bad font-semibold",
            minWidth: "min-w-[160px]",
          },
          {
            key: "sumberAkun",
            label: "Filter Sumber Akun",
            value: sumberAkun,
            options: data.options.sumberAkun,
            placeholder: "Semua Sumber Akun",
            activeClass: "border-warn text-warn font-semibold",
            minWidth: "min-w-[150px]",
          },
          {
            key: "mataUang",
            label: "Filter Mata Uang",
            value: mataUang,
            options: data.options.mataUang,
            placeholder: "Semua Mata Uang",
            activeClass: "border-info text-info font-semibold",
            minWidth: "min-w-[130px]",
          },
        ]}
        search={{
          id: "search-pengeluaran",
          label: "Cari transaksi pengeluaran",
          placeholder: "Cari nama pengeluaran...",
          value: q,
          suggestUrl: "/api/pengeluaran",
          listboxId: "pengeluaran-suggest-list",
        }}
        totalFound={data.meta.total}
        itemLabel="transaksi"
      />

      {/* Tabel & Paginasi Bersama */}
      <Card className="overflow-hidden">
        <PengeluaranTable rows={data.rows} monthLabel={monthLabel} />

        <Pagination
          currentPage={data.meta.page}
          totalPages={data.meta.totalPages}
          totalItems={data.meta.total}
          itemLabel="transaksi"
          accessibleLabel="Paginasi tabel pengeluaran"
          createPageUrl={(targetPage) =>
            buildTransactionListUrl("/pengeluaran", {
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
    <Suspense fallback={<PengeluaranSkeleton />}>
      <PengeluaranContent searchParams={searchParams} />
    </Suspense>
  );
}

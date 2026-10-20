import { Suspense } from "react";
import { connection } from "next/server";
import { MONTH_NAMES } from "@/lib/format";
import { getPengeluaranList } from "@/lib/api";
import ListSkeleton from "@/app/components/list/ListSkeleton";
import ListPagination from "@/app/components/list/ListPagination";
import { getSingleParam } from "@/app/components/list/helpers";
import PengeluaranSummaryCards from "./PengeluaranSummaryCards";
import PengeluaranFilters from "./PengeluaranFilters";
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
    <div className="space-y-6">
      {/* 2 Kartu Ringkasan */}
      <PengeluaranSummaryCards meta={data.meta} />

      {/* Filter Bar & Search */}
      <PengeluaranFilters
        month={month}
        year={year}
        q={q}
        kategori={kategori}
        sumberAkun={sumberAkun}
        mataUang={mataUang}
        options={data.options}
        totalFound={data.meta.total}
      />

      {/* Tabel & Paginasi */}
      <section aria-labelledby="tabel-pengeluaran-heading" className="card overflow-hidden">
        <div className="card-head">
          <div>
            <h2 id="tabel-pengeluaran-heading" className="card-title">
              Transaksi Pengeluaran — {monthLabel}
            </h2>
            <p className="card-sub">
              Rincian seluruh transaksi pengeluaran dan beban operasional
            </p>
          </div>
        </div>

        <PengeluaranTable rows={data.rows} monthLabel={monthLabel} />

        <ListPagination
          page={data.meta.page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          basePath="/pengeluaran"
          params={{
            month,
            year,
            page,
            limit,
            q: q || undefined,
            kategori: kategori || undefined,
            sumberAkun: sumberAkun || undefined,
            mataUang: mataUang || undefined,
          }}
          itemLabel="transaksi"
          ariaLabel="Paginasi tabel pengeluaran"
        />
      </section>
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

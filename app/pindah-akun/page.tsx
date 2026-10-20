import { Suspense } from "react";
import { connection } from "next/server";
import { MONTH_NAMES } from "@/lib/format";
import { getPindahAkunList } from "@/lib/api";
import ListSkeleton from "@/app/components/list/ListSkeleton";
import ListPagination from "@/app/components/list/ListPagination";
import { getSingleParam } from "@/app/components/list/helpers";
import PindahAkunSummaryCards from "./PindahAkunSummaryCards";
import PindahAkunFilters from "./PindahAkunFilters";
import PindahAkunTable from "./PindahAkunTable";

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function PindahAkunSkeleton() {
  return <ListSkeleton ariaLabel="Memuat data pindah akun" cardCount={2} cardCols="sm:grid-cols-2" />;
}

async function PindahAkunContent({ searchParams }: { searchParams: SP }) {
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
  const dariAkun = getSingleParam(sp.dariAkun) ?? "";
  const keAkun = getSingleParam(sp.keAkun) ?? "";

  const queryParams = {
    month,
    year,
    page,
    limit,
    q: q || undefined,
    dariAkun: dariAkun || undefined,
    keAkun: keAkun || undefined,
  };

  const data = await getPindahAkunList(queryParams);
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  return (
    <div className="space-y-6">
      {/* 2 Kartu Ringkasan */}
      <PindahAkunSummaryCards meta={data.meta} monthLabel={monthLabel} />

      {/* Filter Bar, Search, & Export */}
      <PindahAkunFilters
        month={month}
        year={year}
        q={q}
        dariAkun={dariAkun}
        keAkun={keAkun}
        options={data.options}
        totalFound={data.meta.total}
      />

      {/* Tabel & Paginasi */}
      <section aria-labelledby="tabel-pindah-akun-heading" className="card overflow-hidden">
        <div className="card-head">
          <div>
            <h2 id="tabel-pindah-akun-heading" className="card-title">
              Mutasi Pindah Akun — {monthLabel}
            </h2>
            <p className="card-sub">
              Daftar transfer internal dan pergeseran dana antar rekening kas / bank
            </p>
          </div>
        </div>

        <PindahAkunTable rows={data.rows} monthLabel={monthLabel} />

        <ListPagination
          page={data.meta.page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          basePath="/pindah-akun"
          params={{
            month,
            year,
            page,
            limit,
            q: q || undefined,
            dariAkun: dariAkun || undefined,
            keAkun: keAkun || undefined,
          }}
          itemLabel="transaksi"
          ariaLabel="Paginasi tabel pindah akun"
        />
      </section>
    </div>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<PindahAkunSkeleton />}>
      <PindahAkunContent searchParams={searchParams} />
    </Suspense>
  );
}

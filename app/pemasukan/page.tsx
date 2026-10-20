import { Suspense } from "react";
import { connection } from "next/server";
import { MONTH_NAMES } from "@/lib/format";
import { getPemasukanList } from "@/lib/api";
import PemasukanSummaryCards from "./PemasukanSummaryCards";
import PemasukanFilters from "./PemasukanFilters";
import PemasukanTable from "./PemasukanTable";
import PemasukanPagination from "./PemasukanPagination";

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function PemasukanSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Memuat data pemasukan">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-[116px]" />
        ))}
      </div>
      <div className="skeleton h-[72px]" />
      <div className="skeleton h-[460px]" />
    </div>
  );
}

async function PemasukanContent({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  await connection();

  const now = new Date();
  const rawMonth = one(sp.month);
  const rawYear = one(sp.year);
  const month = rawMonth ? Math.min(12, Math.max(1, Number(rawMonth) || now.getMonth() + 1)) : now.getMonth() + 1;
  const year = rawYear ? Number(rawYear) || now.getFullYear() : now.getFullYear();
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const limit = Math.min(100, Math.max(1, Number(one(sp.limit)) || 25));
  const q = one(sp.q) ?? "";
  const liniBisnis = one(sp.liniBisnis) ?? "";
  const akunTujuan = one(sp.akunTujuan) ?? "";
  const mataUang = one(sp.mataUang) ?? "";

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
    <div className="space-y-6">
      {/* 3 Kartu Ringkasan */}
      <PemasukanSummaryCards meta={data.meta} />

      {/* Filter Bar & Search */}
      <PemasukanFilters
        month={month}
        year={year}
        q={q}
        liniBisnis={liniBisnis}
        akunTujuan={akunTujuan}
        mataUang={mataUang}
        options={data.options}
        totalFound={data.meta.total}
      />

      {/* Tabel & Paginasi */}
      <section aria-labelledby="tabel-pemasukan-heading" className="card overflow-hidden">
        <div className="card-head">
          <div>
            <h2 id="tabel-pemasukan-heading" className="card-title">
              Transaksi Pemasukan — {monthLabel}
            </h2>
            <p className="card-sub">
              Rincian uang masuk, tagihan, dan status pelunasan invoice
            </p>
          </div>
        </div>

        <PemasukanTable rows={data.rows} monthLabel={monthLabel} />

        <PemasukanPagination
          page={data.meta.page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          params={{
            month,
            year,
            page,
            limit,
            q: q || undefined,
            liniBisnis: liniBisnis || undefined,
            akunTujuan: akunTujuan || undefined,
            mataUang: mataUang || undefined,
          }}
        />
      </section>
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

import { Suspense } from "react";
import { connection } from "next/server";
import { getAsetList } from "@/lib/server/aset";
import type { AsetListResult } from "@/lib/types/aset";
import ListSkeleton from "@/app/components/list/ListSkeleton";
import { getSingleParam } from "@/app/components/list/helpers";
import ListPagination from "@/app/components/list/ListPagination";
import SaldoKasAwalCard from "@/app/components/SaldoKasAwalCard";
import AsetSummaryCards from "./AsetSummaryCards";
import AsetFilters from "./AsetFilters";
import AsetTable from "./AsetTable";

type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function AsetSkeleton() {
  return (
    <ListSkeleton
      ariaLabel="Memuat data aset dan penyusutan"
      cardCount={4}
      cardCols="sm:grid-cols-2 lg:grid-cols-4"
    />
  );
}

async function AsetContent({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  await connection();

  const rawYear = getSingleParam(sp.year);
  const year = rawYear ? Number(rawYear) || undefined : undefined;
  const status = getSingleParam(sp.status) ?? "ALL";
  const q = getSingleParam(sp.q) ?? "";
  const page = Math.max(1, Number(getSingleParam(sp.page)) || 1);
  const limit = Math.min(100, Math.max(1, Number(getSingleParam(sp.limit)) || 25));

  const result = (await getAsetList({
    year,
    status: status !== "ALL" ? status : undefined,
    q: q || undefined,
    page,
    limit,
  })) as AsetListResult;

  const currentYear = new Date().getFullYear();
  const availableYears = Array.from({ length: 8 }, (_, i) => currentYear - i);

  return (
    <div className="space-y-6">
      {/* 4 Kartu Ringkasan Nilai Aset */}
      <AsetSummaryCards meta={result.meta} />

      {/* Saldo Kas Awal (Kas Berjalan) */}
      <SaldoKasAwalCard />

      {/* Filter Bar, Pencarian & Tombol Aksi */}
      <AsetFilters
        year={year}
        status={status}
        q={q}
        counts={result.meta.counts}
        years={availableYears}
      />

      {/* Tabel & Paginasi */}
      <section aria-labelledby="tabel-aset-heading" className="card overflow-hidden">
        <div className="card-head">
          <div>
            <h2 id="tabel-aset-heading" className="card-title">
              Inventaris Aset Tetap
              {year && <span className="font-normal text-muted ml-1.5">· Tahun {year}</span>}
              {status !== "ALL" && (
                <span className="font-normal text-muted ml-1.5">· {status}</span>
              )}
            </h2>
            <p className="card-sub">
              Daftar inventaris aset tetap, depresiasi garis lurus, dan nilai buku saat ini
            </p>
          </div>
          <span className="text-xs text-muted">
            {result.meta.total.toLocaleString("id-ID")} aset terdaftar
          </span>
        </div>

        <AsetTable rows={result.data} />

        <ListPagination
          page={result.meta.page}
          totalPages={result.meta.totalPages}
          total={result.meta.total}
          basePath="/aset-bersih"
          params={{
            year: year ?? undefined,
            status: status !== "ALL" ? status : undefined,
            q: q || undefined,
            limit: limit !== 25 ? limit : undefined,
          }}
          itemLabel="aset"
          ariaLabel="Paginasi tabel aset"
        />
      </section>
    </div>
  );
}

export default function AsetBersihPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<AsetSkeleton />}>
      <AsetContent searchParams={searchParams} />
    </Suspense>
  );
}

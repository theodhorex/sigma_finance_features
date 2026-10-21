import { Suspense } from "react";
import { connection } from "next/server";
import { MONTH_NAMES } from "@/lib/format";
import { getPindahAkunList } from "@/lib/api";
import { Card } from "@/app/components/ui/Card";
import { Pagination } from "@/app/components/ui/Pagination";
import { ExportButton } from "@/app/components/ui/ExportButton";
import ListSkeleton from "@/app/components/list/ListSkeleton";
import ListFilterBar from "@/app/components/list/ListFilterBar";
import {
  getSingleParam,
  buildListQueryString,
  buildTransactionListUrl,
} from "@/app/components/list/helpers";
import PindahAkunSummaryCards from "./PindahAkunSummaryCards";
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

  const exportParams: Record<string, string | number | undefined | null> = {
    month,
    year,
  };
  if (dariAkun) exportParams.dariAkun = dariAkun;
  if (keAkun) exportParams.keAkun = keAkun;
  if (q) exportParams.q = q;
  const exportHref = `/api/pindah-akun/export?${buildListQueryString(exportParams)}`;

  return (
    <div className="space-y-4">
      {/* Bilah kerja: Kepala judul, deskripsi, dan tombol ekspor */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="tabel-pindah-akun-heading" className="card-title">
            Mutasi Pindah Akun — {monthLabel}
          </h2>
          <p className="card-sub">
            Daftar transfer internal dan pergeseran dana antar rekening kas / bank
          </p>
        </div>
        <ExportButton
          downloadUrl={exportHref}
          accessibleLabel="Unduh data mutasi pindah akun ke CSV"
          buttonLabel="Ekspor CSV"
        />
      </div>

      {/* Ringkasan Angka Padat Satu Baris */}
      <PindahAkunSummaryCards meta={data.meta} monthLabel={monthLabel} />

      {/* Filter Bar & Search Bersama */}
      <ListFilterBar
        basePath="/pindah-akun"
        ariaLabel="Filter Pindah Akun"
        month={month}
        year={year}
        filters={[
          {
            key: "dariAkun",
            label: "Filter Akun Asal",
            value: dariAkun,
            options: data.options.dariAkun,
            placeholder: "Semua Akun Asal",
            activeClass: "border-warn text-warn font-semibold",
            minWidth: "min-w-[160px]",
          },
          {
            key: "keAkun",
            label: "Filter Akun Tujuan",
            value: keAkun,
            options: data.options.keAkun,
            placeholder: "Semua Akun Tujuan",
            activeClass: "border-info text-info font-semibold",
            minWidth: "min-w-[160px]",
          },
        ]}
        search={{
          id: "search-pindah-akun",
          label: "Cari transaksi pindah akun",
          placeholder: "Cari akun atau catatan...",
          value: q,
          suggestUrl: "/api/pindah-akun",
          listboxId: "pindah-akun-suggest-list",
        }}
        totalFound={data.meta.total}
        itemLabel="transaksi"
      />

      {/* Tabel & Paginasi Bersama */}
      <Card className="overflow-hidden">
        <PindahAkunTable rows={data.rows} monthLabel={monthLabel} />

        <Pagination
          currentPage={data.meta.page}
          totalPages={data.meta.totalPages}
          totalItems={data.meta.total}
          itemLabel="transaksi"
          accessibleLabel="Paginasi tabel pindah akun"
          createPageUrl={(targetPage) =>
            buildTransactionListUrl("/pindah-akun", {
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
    <Suspense fallback={<PindahAkunSkeleton />}>
      <PindahAkunContent searchParams={searchParams} />
    </Suspense>
  );
}

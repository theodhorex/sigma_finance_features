import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSingleParam } from "@/app/components/list/helpers";
import ListSkeleton from "@/app/components/list/ListSkeleton";
import { getTransaksiKategori } from "@/lib/server/neraca";
import { getEkuitasCategoryBySlug, type EkuitasCategoryInfo } from "../slug";
import KategoriDetailView from "@/app/aset/components/KategoriDetailView";

export const instant = false;

type Params = Promise<{ slug: string }>;
type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function EkuitasCategorySkeleton() {
  return (
    <ListSkeleton
      ariaLabel="Memuat data kategori ekuitas"
      cardCount={3}
      cardCols="sm:grid-cols-3"
    />
  );
}

async function EkuitasSlugContent({
  category,
  slug,
  searchParams,
}: {
  category: EkuitasCategoryInfo;
  slug: string;
  searchParams: SP;
}) {
  const sp = await searchParams;
  const rawYear = getSingleParam(sp.year);
  const rawMonth = getSingleParam(sp.month);
  const q = getSingleParam(sp.q) ?? "";
  const page = Math.max(1, Number(getSingleParam(sp.page)) || 1);
  const limit = Math.min(100, Math.max(1, Number(getSingleParam(sp.limit)) || 25));

  const year = rawYear ? Number(rawYear) || undefined : undefined;
  const month = rawMonth
    ? Math.min(12, Math.max(1, Number(rawMonth)))
    : undefined;

  const data = await getTransaksiKategori(
    category.id,
    { month, year, q },
    { page, limit }
  );

  return (
    <KategoriDetailView
      kategori={{
        id: category.id,
        nama: category.nama,
        slug,
        kategoriNeraca: category.kategoriNeraca,
        saldoNormal: category.saldoNormal,
      }}
      pilarLabel="Ekuitas"
      basePath={`/ekuitas/${slug}`}
      period={data.period}
      ringkasan={data.ringkasan}
      transaksi={data.transaksi}
      pagination={data.pagination}
      searchParams={{
        month,
        year,
        q,
        page,
      }}
    />
  );
}

export default async function EkuitasSlugPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SP;
}) {
  const { slug } = await params;
  await connection();
  const category = await getEkuitasCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  return (
    <Suspense fallback={<EkuitasCategorySkeleton />}>
      <EkuitasSlugContent category={category} slug={slug} searchParams={searchParams} />
    </Suspense>
  );
}

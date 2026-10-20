import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSingleParam } from "@/app/components/list/helpers";
import ListSkeleton from "@/app/components/list/ListSkeleton";
import { getKasBerjalan } from "@/lib/server/aset";
import { getTransaksiKategori } from "@/lib/server/neraca";
import type { KasBerjalanResult } from "@/lib/types/aset";
import { getAsetCategoryBySlug, type AsetCategoryInfo } from "../slug";
import KategoriDetailView from "../components/KategoriDetailView";
import KasBerjalanView from "../components/KasBerjalanView";

export const instant = false;

type Params = Promise<{ slug: string }>;
type SP = Promise<{ [key: string]: string | string[] | undefined }>;

function AsetCategorySkeleton() {
  return (
    <ListSkeleton
      ariaLabel="Memuat data kategori aset"
      cardCount={3}
      cardCols="sm:grid-cols-3"
    />
  );
}

async function AsetSlugContent({
  category,
  slug,
  searchParams,
}: {
  category: AsetCategoryInfo;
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

  // Kasus Khusus: Kas Berjalan
  if (slug === "kas-berjalan") {
    const rawType = getSingleParam(sp.type)?.toUpperCase();
    const type =
      rawType === "MASUK" || rawType === "KELUAR" || rawType === "MUTASI"
        ? rawType
        : "ALL";
    const akun = getSingleParam(sp.akun) ?? "";

    // getKasBerjalan menggunakan month index 0-11
    const monthIndex = month !== undefined ? month - 1 : undefined;

    const result = (await getKasBerjalan({
      year,
      month: monthIndex,
      type,
      akun: akun || undefined,
      q: q || undefined,
      page,
      limit,
    })) as KasBerjalanResult;

    return (
      <KasBerjalanView
        data={result}
        searchParams={{
          year,
          month,
          type,
          akun,
          q,
          page,
        }}
        basePath={`/aset/${slug}`}
      />
    );
  }

  // Kategori Aset Reguler (cth: aset-tetap, akumulasi-penyusutan)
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
      pilarLabel="Aset"
      basePath={`/aset/${slug}`}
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

export default async function AsetSlugPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SP;
}) {
  const { slug } = await params;
  await connection();
  const category = await getAsetCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  return (
    <Suspense fallback={<AsetCategorySkeleton />}>
      <AsetSlugContent category={category} slug={slug} searchParams={searchParams} />
    </Suspense>
  );
}
